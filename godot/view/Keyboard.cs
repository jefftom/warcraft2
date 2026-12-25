// Letters to be picked with a controller, for somebody who has no keys: names, addresses, the
// four-letter code of a game, and what one wants to say to the others.
using System;
using Godot;

namespace Kop;

public sealed partial class Keyboard : CanvasLayer
{
    static readonly string[] ROWS = ["1234567890", "qwertyuiop", "asdfghjkl'", "zxcvbnm,.?", "-:/!_"];

    readonly LineEdit to;
    readonly Action close;
    readonly string before;
    Control root;
    Label shown;
    bool large;
    readonly System.Collections.Generic.List<Button> letters = [];

    /// <summary>What lies over the page, for whoever walks through its buttons.</summary>
    public Control Sheet => root;

    /// <summary>Writes into `to`. `close` puts it away.</summary>
    public Keyboard(LineEdit to, Action close)
    {
        this.to = to;
        this.close = close;
        before = to.Text;
        Layer = 50;
        large = to.Text == "" && to.MaxLength != 4;
    }

    public override void _Ready()
    {
        root = new Control { Theme = Ui.Theme, MouseFilter = Control.MouseFilterEnum.Stop };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        var dark = new ColorRect { Color = new Color(0, 0, 0, 0.45f), MouseFilter = Control.MouseFilterEnum.Ignore };
        dark.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(dark);
        var mid = new CenterContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        mid.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(mid);
        var p = new PanelContainer();
        p.AddThemeStyleboxOverride("panel", Ui.Box("#231a12", "#a5803f", 2, 8, 20, 0.98f));
        mid.AddChild(p);
        var box = new VBoxContainer();
        box.AddThemeConstantOverride("separation", 7);
        p.AddChild(box);
        box.AddChild(shown = Ui.Label("", 27, null, Ui.Bold));
        shown.ClipText = true;
        shown.CustomMinimumSize = new Vector2(690, 44);
        for (int r = 0; r < ROWS.Length; r++)
        {
            var row = new HBoxContainer();
            row.AddThemeConstantOverride("separation", 7);
            box.AddChild(row);
            foreach (char c in ROWS[r])
            {
                Button b = null;
                b = Ui.Button($"{c}", () => Add(b.Text), 24, 63);
                b.CustomMinimumSize = new Vector2(63, 52);
                if (c == 'g') b.Name = "Chief"; // the middle, from where nothing is far
                letters.Add(b);
                row.AddChild(b);
            }
            if (r < ROWS.Length - 1) continue;
            row.AddChild(Ui.Button("Large", () =>
            {
                large = !large;
                Tell();
            }, 19, 98));
            row.AddChild(Ui.Button("Space", () => Add(" "), 19, 113));
            row.AddChild(Ui.Button("Delete", Delete, 19, 113));
        }
        var last = new HBoxContainer();
        last.AddThemeConstantOverride("separation", 10);
        box.AddChild(last);
        var keys = Pad.Keys;
        var help = Ui.Label($"{keys.X} deletes, {keys.Y} makes a space, {keys.Start} is done", 16, Ui.Dim);
        help.SizeFlagsHorizontal = Control.SizeFlags.ExpandFill;
        last.AddChild(help);
        last.AddChild(Ui.Back("Never mind", Forget, 20, 130));
        last.AddChild(Ui.Button("Done", Done, 20, 130));
        Tell();
    }

    void Tell()
    {
        shown.Text = to.Text + "_";
        bool big = large || to.MaxLength == 4;
        foreach (var b in letters) b.Text = big ? b.Text.ToUpperInvariant() : b.Text.ToLowerInvariant();
    }

    void Add(string c)
    {
        if (to.MaxLength > 0 && to.Text.Length >= to.MaxLength) return;
        to.Text += c;
        large = false;
        Tell();
        to.EmitSignal(LineEdit.SignalName.TextChanged, to.Text);
    }

    public void Space() => Add(" ");

    public void Delete()
    {
        if (to.Text != "") to.Text = to.Text[..^1];
        Tell();
        to.EmitSignal(LineEdit.SignalName.TextChanged, to.Text);
    }

    void Forget()
    {
        to.Text = before;
        to.EmitSignal(LineEdit.SignalName.TextChanged, before);
        close();
    }

    public void Done()
    {
        close();
        to.EmitSignal(LineEdit.SignalName.TextSubmitted, to.Text);
    }
}
