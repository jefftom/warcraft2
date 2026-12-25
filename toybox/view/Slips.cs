// Listens for errors in our own code while something is checked: the engine only writes them down
// and goes on, so a check could end well although half the picture stood still.
using Godot;
using Godot.Collections;

namespace Kop;

public sealed partial class Slips : Logger
{
    public int Count;
    public string First;

    public override void _LogError(string function, string file, int line, string code, string rationale, bool editorNotify, int errorType, Array<ScriptBacktrace> scriptBacktraces)
    {
        // Warnings with an exception in them are those that were caught and dealt with.
        if (errorType == (int)ErrorType.Warning || !(code + rationale).Contains("Exception")) return;
        if (System.Threading.Interlocked.Increment(ref Count) == 1) First = code;
    }
}
