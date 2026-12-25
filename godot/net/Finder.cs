// Finds the games that wait for players on the same network, so that nobody has to type an
// address: whoever looks calls out to everybody, and whoever has a room open answers.
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Kop.Rules;

namespace Kop.Net;

/// <summary>A game somebody has open.</summary>
public sealed record Found(string Address, string Code, string Host, int People, bool Fits)
{
    public long Seen;
}

/// <summary>Calls out every now and then, and keeps a list of who answers.</summary>
public sealed class Finder : IDisposable
{
    internal const string CALL = "Kingdoms of Plastic, who is there?";
    const int EVERY_MS = 1500, FORGET_MS = 5000, MOST = 20;

    readonly UdpClient udp;
    readonly ConcurrentQueue<(IPAddress From, byte[] Data)> heard = new();
    readonly List<Found> list = [];
    readonly int port;
    long next;
    volatile bool over;

    public IReadOnlyList<Found> Games => list;

    public Finder(int port = Protocol.PORT)
    {
        this.port = port;
        try
        {
            udp = new UdpClient(new IPEndPoint(IPAddress.Any, 0)) { EnableBroadcast = true };
            Deaf(udp);
            _ = Task.Run(Listen);
        }
        catch (SocketException)
        {
            over = true; // no network at all
        }
    }

    /// <summary>On Windows, one answer that couldn't be delivered would otherwise end the listening.</summary>
    internal static void Deaf(UdpClient udp)
    {
        if (OperatingSystem.IsWindows()) udp.Client.IOControl(-1744830452, [0], null); // SIO_UDP_CONNRESET
    }

    async Task Listen()
    {
        while (!over)
        {
            try
            {
                var got = await udp.ReceiveAsync();
                if (heard.Count < 100) heard.Enqueue((got.RemoteEndPoint.Address, got.Buffer));
            }
            catch (Exception) when (over)
            {
                return;
            }
            catch (SocketException)
            {
                await Task.Delay(200);
            }
        }
    }

    static IEnumerable<IPAddress> Everybody()
    {
        yield return IPAddress.Loopback;
        yield return IPAddress.Broadcast;
        UnicastIPAddressInformation[] own;
        try
        {
            own = NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up).SelectMany(n => n.GetIPProperties().UnicastAddresses).Where(a => a.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a.Address)).ToArray();
        }
        catch (NetworkInformationException)
        {
            yield break;
        }
        foreach (var a in own)
        {
            var (ip, mask) = (a.Address.GetAddressBytes(), a.IPv4Mask.GetAddressBytes());
            yield return new IPAddress(ip.Select((b, i) => (byte)(b | ~mask[i])).ToArray());
        }
    }

    /// <summary>Calls out if it is time to, and takes in the answers. Returns whether the list has changed.</summary>
    public bool Poll()
    {
        if (over) return false;
        long now = Environment.TickCount64;
        if (now >= next)
        {
            next = now + EVERY_MS;
            var call = Encoding.UTF8.GetBytes(CALL);
            foreach (var to in Everybody().Distinct())
            {
                try
                {
                    udp.Send(call, call.Length, new IPEndPoint(to, port));
                }
                catch (SocketException)
                {
                    // Not on this network, then.
                }
            }
        }
        bool changed = list.RemoveAll(g => now - g.Seen > FORGET_MS) > 0;
        while (heard.TryDequeue(out var h))
        {
            foreach (var g in Read(h.From, h.Data))
            {
                g.Seen = now;
                // The same computer answers under several addresses: once is enough.
                int i = list.FindIndex(x => x.Code == g.Code && x.Host == g.Host);
                if (i < 0 && list.Count >= MOST) continue;
                changed |= i < 0 || list[i] with { Address = g.Address } != g;
                if (i < 0) list.Add(g);
                else list[i] = g with { Address = list[i].Address };
            }
        }
        return changed;
    }

    static List<Found> Read(IPAddress from, byte[] data)
    {
        var games = new List<Found>();
        try
        {
            using var doc = JsonDocument.Parse(data);
            var m = doc.RootElement;
            if (!Loose.Whole(m, "port", out int port) || port is < 1 or > 65535) return games;
            bool fits = Relay.Same(m, Protocol.Rules);
            foreach (var r in Loose.List(Loose.Get(m, "rooms"), 8))
                if (Relay.Text(r, "code", 8) is { Length: 4 } code) games.Add(new Found(port == Protocol.PORT ? $"{from}" : $"{from}:{port}", code, Relay.Text(r, "host", 20), Loose.Int(r, "people", 0, 4, 0), fits));
        }
        catch (JsonException)
        {
            // Somebody else's.
        }
        return games;
    }

    public void Dispose()
    {
        over = true;
        udp?.Dispose();
    }
}

/// <summary>Answers those who look for a game. Belongs to a Relay.</summary>
sealed class Answerer : IDisposable
{
    readonly UdpClient udp;
    volatile bool over;

    public Answerer(int port, int door, Func<JsonArray> rooms)
    {
        try
        {
            // Several games may be open on one computer. Whoever calls out to everybody reaches them all.
            udp = new UdpClient { ExclusiveAddressUse = false };
            udp.Client.SetSocketOption(SocketOptionLevel.Socket, SocketOptionName.ReuseAddress, true);
            udp.Client.Bind(new IPEndPoint(IPAddress.Any, port));
            Finder.Deaf(udp);
        }
        catch (SocketException)
        {
            return; // somebody else answers here; one can still type the address
        }
        _ = Task.Run(async () =>
        {
            while (!over)
            {
                try
                {
                    var got = await udp.ReceiveAsync();
                    if (!Near(got.RemoteEndPoint.Address) || Encoding.UTF8.GetString(got.Buffer) != Finder.CALL) continue;
                    var list = rooms();
                    if (list.Count == 0) continue;
                    var data = Encoding.UTF8.GetBytes(new JsonObject { ["port"] = door, ["v"] = Protocol.VERSION, ["rules"] = Protocol.Rules, ["rooms"] = list }.ToJsonString());
                    await udp.SendAsync(data, data.Length, got.RemoteEndPoint);
                }
                catch (Exception) when (over)
                {
                    return;
                }
                catch (SocketException)
                {
                    await Task.Delay(200);
                }
            }
        });
    }

    /// <summary>Only people on the same network are told: nobody out there needs to know.</summary>
    static bool Near(IPAddress a)
    {
        var b = a.GetAddressBytes();
        return IPAddress.IsLoopback(a) || b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and < 32) || (b[0] == 192 && b[1] == 168) || (b[0] == 169 && b[1] == 254) || (b[0] == 100 && b[1] is >= 64 and < 128);
    }

    public void Dispose()
    {
        over = true;
        udp?.Dispose();
    }
}
