// The connection to the server: the first half of src/net.js. Its threads only carry messages; they
// are handed out in Poll(), which the game calls once a frame.
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Channels;
using System.Threading.Tasks;

namespace Kop.Net;

/// <summary>One line to the server, as long as it holds.</summary>
sealed class Wire
{
    const int BIG = 8_000_000; // no message is longer

    public enum State { Opening, Open, Closed }

    readonly ClientWebSocket ws = new();
    readonly CancellationTokenSource stop = new();
    readonly Channel<byte[]> out_ = Channel.CreateUnbounded<byte[]>(new UnboundedChannelOptions { SingleReader = true });
    readonly ConcurrentQueue<JsonElement> in_ = new();
    volatile State state = State.Opening;
    int code = -1; // to close with

    public State Now => state;
    public bool Next(out JsonElement m) => in_.TryDequeue(out m);

    public Wire(Uri url)
    {
        ws.Options.Proxy = null;
        _ = Task.Run(() => Run(url));
    }

    async Task Run(Uri url)
    {
        try
        {
            await ws.ConnectAsync(url, stop.Token);
            state = State.Open;
            var sending = Task.Run(Send);
            await Receive();
            out_.Writer.TryComplete();
            await sending;
        }
        catch
        {
            // Whatever went wrong, the line is dead; Link makes another.
        }
        state = State.Closed;
        ws.Dispose();
    }

    async Task Send()
    {
        try
        {
            await foreach (var data in out_.Reader.ReadAllAsync(stop.Token)) await ws.SendAsync(data, WebSocketMessageType.Text, true, stop.Token);
            if (code >= 0 && ws.State is WebSocketState.Open or WebSocketState.CloseReceived)
            {
                await ws.CloseOutputAsync((WebSocketCloseStatus)code, null, stop.Token);
                stop.CancelAfter(2000); // for the answer
            }
        }
        catch
        {
            stop.Cancel();
        }
    }

    async Task Receive()
    {
        var part = new byte[64 * 1024];
        var whole = new MemoryStream();
        while (true)
        {
            var got = await ws.ReceiveAsync(part, stop.Token);
            if (got.MessageType == WebSocketMessageType.Close) return;
            whole.Write(part, 0, got.Count);
            if (whole.Length > BIG) return;
            if (!got.EndOfMessage) continue;
            try
            {
                using var doc = JsonDocument.Parse(whole.GetBuffer().AsMemory(0, (int)whole.Length));
                if (doc.RootElement.ValueKind == JsonValueKind.Object) in_.Enqueue(doc.RootElement.Clone());
            }
            catch (JsonException)
            {
                // Not from our server.
            }
            whole.SetLength(0);
        }
    }

    public void Say(string text)
    {
        if (state == State.Open) out_.Writer.TryWrite(Encoding.UTF8.GetBytes(text));
    }

    /// <summary>Sends what is still to be sent, and hangs up. `status` 1000 is a goodbye, anything else means to come back.</summary>
    public void Close(int status = 1000)
    {
        code = status;
        if (state == State.Opening) stop.Cancel();
        out_.Writer.TryComplete();
        if (!stop.IsCancellationRequested) stop.CancelAfter(4000);
    }
}

/// <summary>
/// A connection to the meeting point. Once a match has begun, a connection that breaks is made
/// again: `Resume` gives the messages to begin with. `Trying` is true in the meantime.
/// </summary>
public sealed class Link
{
    const int SILENT_MS = 6000; // without a word from the server, while it should say who we wait for
    const int PATIENT_MS = 5000; // for one try to connect
    const int GIVE_UP_MS = 120_000;
    const int PAUSE_MS = 1000; // between two tries
    const int BROKEN = 4000; // closed, but not to say goodbye

    public readonly Uri Url;
    public Func<IEnumerable<string>> Resume;
    public bool Closed { get; private set; }
    public bool Gone { get; private set; } // the server says that there is nothing to come back to
    public bool Opened { get; private set; }
    public bool Trying => since > 0;
    /// <summary>Called once when there is no way back, or when the server couldn't be reached at all.</summary>
    public Action Ended;
    /// <summary>Called when the server is there for the first time: now one can talk to it.</summary>
    public Action Reached;
    /// <summary>A message made no sense. The game goes on without it.</summary>
    public Action<Exception> Trouble;

    readonly Dictionary<string, Action<JsonElement>> handlers = [];
    Wire wire;
    long since, heard, begun, again; // when it broke, when we last heard anything, when this try began, when to try next
    bool greeted;

    static long Now => Environment.TickCount64;

    public Link(Uri url)
    {
        Url = url;
        Dial();
    }

    void Dial()
    {
        wire = new Wire(Url);
        begun = heard = Now;
        again = 0;
        greeted = false;
    }

    public void On(string type, Action<JsonElement> what) => handlers[type] = what;

    /// <summary>Hands out what has arrived and looks after the connection. Call it once a frame.</summary>
    public void Poll()
    {
        if (Closed) return;
        var state = wire.Now; // before looking at what has arrived, or the last words could be missed
        if (state == Wire.State.Open && !greeted)
        {
            greeted = true;
            if (Trying) foreach (var m in Resume()) wire.Say(m);
            if (!Opened)
            {
                Opened = true;
                Reached?.Invoke();
            }
        }
        while (!Closed && wire.Next(out var m))
        {
            heard = Now;
            var type = Rules.Loose.Text(m, "t", 20);
            if (type == "back") since = 0;
            else if (type == "gone")
            {
                Gone = true;
                End();
            }
            else if (handlers.TryGetValue(type, out var what))
            {
                try
                {
                    what(m);
                }
                catch (Exception e) when (e is FormatException or InvalidOperationException or KeyNotFoundException or JsonException)
                {
                    Trouble?.Invoke(e);
                }
            }
        }
        if (Closed) return;
        if (again > 0)
        {
            if (Now >= again) Dial();
            return;
        }
        if (state == Wire.State.Opening && Now - begun > PATIENT_MS)
        {
            wire.Close(BROKEN);
            Broke();
        }
        else if (state == Wire.State.Closed) Broke();
    }

    void Broke()
    {
        bool first = !Trying;
        if (first) since = Math.Max(1, Now);
        if (Resume == null || !Opened || Now - since > GIVE_UP_MS) End();
        else if (first) Dial();
        else again = Now + PAUSE_MS;
    }

    /// <summary>Called while the game waits: a dead connection may not know that it is dead.</summary>
    public void Listen()
    {
        if (Closed || Resume == null || again > 0 || (Trying && wire.Now != Wire.State.Open) || Now - heard < SILENT_MS) return;
        wire.Close(BROKEN);
        Broke();
    }

    /// <summary>There is no way back.</summary>
    void End()
    {
        if (Closed) return;
        since = 0;
        Close();
        Ended?.Invoke();
    }

    public void Send(string message) => wire.Say(message);
    public void Send(JsonObject message) => wire.Say(Relay.Write(message));

    static JsonObject Hello(string type) => new() { ["t"] = type, ["v"] = Protocol.VERSION, ["rules"] = Protocol.Rules };

    public void Host(string name)
    {
        var m = Hello("host");
        m["name"] = name;
        Send(m);
    }

    public void Join(string name, string code)
    {
        var m = Hello("join");
        m["name"] = name;
        m["code"] = code;
        Send(m);
    }

    /// <summary>What to say to get one's place in a running match again. `have` is the last turn that arrived, or null for somebody with nothing.</summary>
    public static JsonObject Back(string code, string key, int? have = null)
    {
        var m = Hello("back");
        m["code"] = code;
        m["key"] = key;
        if (have != null) m["have"] = have;
        return m;
    }

    public void Close() => Leave(1000);

    /// <summary>For good. The reason says whether that is a goodbye (1000) or somebody may be back (1001).</summary>
    public void Leave(int reason)
    {
        Closed = true;
        wire.Close(reason);
    }

    /// <summary>For tests: the line breaks, as if somebody had pulled the cable.</summary>
    public void Cut() => wire.Close(BROKEN);
}
