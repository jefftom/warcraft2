// The server's end of a WebSocket (RFC 6455), as much of it as the game needs. .NET's own can't
// send pings, and without them nobody would notice that a player's cable has been pulled.
using System;
using System.Buffers.Binary;
using System.Collections.Generic;
using System.IO;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Channels;
using System.Threading.Tasks;

namespace Kop.Net;

sealed class Line
{
    public const int NO_STATUS = 1005, ABNORMAL = 1006;
    const int GREETING_MS = 10_000, GREETING_BYTES = 16_384, MAX_WAITING = 24_000_000; // bytes that somebody hasn't taken yet
    const int TEXT = 1, BINARY = 2, CLOSE = 8, PING = 9, PONG = 10;

    static readonly UTF8Encoding Strict = new(false, true);

    readonly Socket socket;
    readonly int big;
    readonly Channel<byte[]> out_ = Channel.CreateUnbounded<byte[]>(new UnboundedChannelOptions { SingleReader = true });
    Stream stream;
    long waiting;
    volatile bool open;

    public bool Open => open;
    public Action<string> Message; // a whole one
    public Action Pong;
    public Action<int> Closed; // with the other side's reason; called once, and only if it was ever open

    public Line(Socket socket, int big)
    {
        this.socket = socket;
        this.big = big;
        socket.NoDelay = true;
    }

    /// <summary>Greets whoever is there and listens until they are gone. `ready` is called before the first message.</summary>
    public async Task Run(string path, Action<Line> ready)
    {
        int code = ABNORMAL;
        try
        {
            stream = new NetworkStream(socket, true);
            if (!await Greet(path)) return;
            open = true;
            ready(this);
            _ = Task.Run(Send);
            code = await Listen();
        }
        catch
        {
            // Gone, or they don't speak our language. Either way the line is dead.
        }
        finally
        {
            bool was = open;
            open = false;
            // What has been said last, and the goodbye, still go out.
            out_.Writer.TryComplete();
            try
            {
                if (was) Closed?.Invoke(code);
            }
            finally
            {
                if (!was || code == ABNORMAL) socket.Dispose();
                else _ = Task.Delay(2000).ContinueWith(_ => socket.Dispose());
            }
        }
    }

    async Task<bool> Greet(string path)
    {
        using var late = new CancellationTokenSource(GREETING_MS);
        var head = new List<byte>();
        var one = new byte[1];
        while (!(head.Count >= 4 && head[^1] == '\n' && head[^2] == '\r' && head[^3] == '\n'))
        {
            if (head.Count >= GREETING_BYTES || await stream.ReadAsync(one, late.Token) == 0) return false;
            head.Add(one[0]);
        }
        var lines = Encoding.Latin1.GetString(head.ToArray()).Split("\r\n");
        var first = lines[0].Split(' ');
        var fields = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var l in lines[1..]) if (l.IndexOf(':') is > 0 and var at) fields[l[..at]] = l[(at + 1)..].Trim();
        bool socketWanted = fields.TryGetValue("Upgrade", out var up) && up.Contains("websocket", StringComparison.OrdinalIgnoreCase) && fields.TryGetValue("Sec-WebSocket-Key", out _);
        bool ours = first.Length > 1 && first[0] == "GET" && first[1].Split('?')[0] == path;
        if (!socketWanted || !ours)
        {
            const string HELLO = "Somebody plays Kingdoms of Plastic here. Join from inside the game.\n";
            var status = socketWanted ? "400 Bad Request" : "200 OK";
            await stream.WriteAsync(Encoding.ASCII.GetBytes($"HTTP/1.1 {status}\r\nContent-Type: text/plain\r\nContent-Length: {HELLO.Length}\r\nConnection: close\r\n\r\n{HELLO}"), late.Token);
            return false;
        }
        var accept = Convert.ToBase64String(SHA1.HashData(Encoding.ASCII.GetBytes(fields["Sec-WebSocket-Key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")));
        await stream.WriteAsync(Encoding.ASCII.GetBytes($"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n"), late.Token);
        return true;
    }

    // Returns the other side's reason for closing.
    async Task<int> Listen()
    {
        var from = new BufferedStream(stream, 64 * 1024);
        var head = new byte[8];
        var mask = new byte[4];
        var whole = new MemoryStream();
        bool begun = false;
        while (true)
        {
            await from.ReadExactlyAsync(head.AsMemory(0, 2));
            bool last = (head[0] & 0x80) != 0;
            int kind = head[0] & 0x0f;
            // Every player masks what they send, and nobody has agreed on anything special.
            if ((head[0] & 0x70) != 0 || (head[1] & 0x80) == 0) return Hang(1002);
            long length = head[1] & 0x7f;
            if (length == 126)
            {
                await from.ReadExactlyAsync(head.AsMemory(0, 2));
                length = BinaryPrimitives.ReadUInt16BigEndian(head);
            }
            else if (length == 127)
            {
                await from.ReadExactlyAsync(head);
                length = BinaryPrimitives.ReadInt64BigEndian(head);
            }
            if (length < 0 || length + whole.Length > big) return Hang(1009);
            if (kind >= CLOSE && (length > 125 || !last)) return Hang(1002);
            await from.ReadExactlyAsync(mask);
            var data = new byte[length];
            await from.ReadExactlyAsync(data);
            for (int i = 0; i < data.Length; i++) data[i] ^= mask[i & 3];
            switch (kind)
            {
                case CLOSE:
                    int code = data.Length >= 2 ? BinaryPrimitives.ReadUInt16BigEndian(data) : NO_STATUS;
                    Put(CLOSE, data.Length >= 2 ? data[..2] : []);
                    return code;
                case PING:
                    Put(PONG, data);
                    continue;
                case PONG:
                    Pong?.Invoke();
                    continue;
                case TEXT or BINARY when !begun:
                case 0 when begun:
                    begun = !last;
                    whole.Write(data);
                    if (!last) continue;
                    string text;
                    try
                    {
                        text = Strict.GetString(whole.GetBuffer(), 0, (int)whole.Length);
                    }
                    catch (ArgumentException)
                    {
                        return Hang(1007);
                    }
                    whole.SetLength(0);
                    if (whole.Capacity > 1_000_000) whole.Capacity = 0;
                    Message?.Invoke(text);
                    continue;
                default:
                    return Hang(1002);
            }
        }
    }

    int Hang(int code)
    {
        Close(code);
        return ABNORMAL;
    }

    async Task Send()
    {
        try
        {
            await foreach (var data in out_.Reader.ReadAllAsync())
            {
                await stream.WriteAsync(data);
                Interlocked.Add(ref waiting, -data.Length);
            }
        }
        catch
        {
            socket.Dispose(); // which ends the listening too
        }
    }

    void Put(int kind, ReadOnlySpan<byte> data)
    {
        int more = data.Length < 126 ? 0 : data.Length < 65536 ? 2 : 8;
        var frame = new byte[2 + more + data.Length];
        frame[0] = (byte)(0x80 | kind);
        frame[1] = (byte)(more == 0 ? data.Length : more == 2 ? 126 : 127);
        if (more == 2) BinaryPrimitives.WriteUInt16BigEndian(frame.AsSpan(2), (ushort)data.Length);
        if (more == 8) BinaryPrimitives.WriteInt64BigEndian(frame.AsSpan(2), data.Length);
        data.CopyTo(frame.AsSpan(2 + more));
        if (!out_.Writer.TryWrite(frame)) return;
        if (Interlocked.Add(ref waiting, frame.Length) > MAX_WAITING) Cut();
    }

    public void Say(string text)
    {
        if (open) Put(TEXT, Encoding.UTF8.GetBytes(text));
    }

    public void Ping()
    {
        if (open) Put(PING, []);
    }

    /// <summary>Says goodbye. The other side answers and hangs up.</summary>
    public void Close(int code = 1000)
    {
        if (!open) return;
        open = false;
        Span<byte> reason = stackalloc byte[2];
        BinaryPrimitives.WriteUInt16BigEndian(reason, (ushort)code);
        Put(CLOSE, reason);
        out_.Writer.TryComplete();
        _ = Task.Delay(2000).ContinueWith(_ => socket.Dispose());
    }

    /// <summary>Hangs up without a word.</summary>
    public void Cut() => socket.Dispose();
}
