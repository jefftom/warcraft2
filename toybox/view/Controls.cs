// The mouse and the keys: picking, orders, groups and the camera. A controller (Pad) sends
// the same events as a mouse, and calls some of this by itself.
using System;
using System.Collections.Generic;
using System.Linq;
using Godot;
using Kop.Rules;

namespace Kop;

public enum Aim { None, Move, Attack, Patrol, Harvest, Repair, Rally, Build, Unload, Ability, Spell, Blast }

public sealed partial class Controls : Node3D
{
    readonly Battle battle;
    Game G => battle.Game;
    public readonly List<int> Selected = [];
    public int Hover;
    public Aim Aiming;
    public string BuildType; // or the spell that is to be cast
    public bool BuildMenu;
    public int BuildPage;
    /// <summary>Who casts, and how wide it reaches.</summary>
    public int Caster;
    public float Radius;
    public Action Changed;

    readonly List<int>[] groups = new List<int>[10];
    Vector2 dragFrom, mouse;
    bool dragging, maybeDrag, panning;
    double lastClick, lastGroup;
    int lastClicked, lastGroupKey = -1;
    Node3D ghost;
    List<MeshInstance3D> ghostParts;
    string ghostType;
    double clock;
    int idleAt;

    public Controls(Battle battle)
    {
        this.battle = battle;
        Name = "Controls";
        for (int i = 0; i < 10; i++) groups[i] = [];
    }

    bool Off => battle.Demo || battle.Hud == null;

    public IEnumerable<Unit> Units => Selected.Select(id => G.Get(id)).OfType<Unit>().Where(u => !u.Dead);
    public Building House => Selected.Count == 1 ? G.Get(Selected[0]) as Building : null;
    public List<Unit> Mine => Units.Where(u => u.Owner == battle.Me).ToList();
    public Rect2? Box => dragging ? new Rect2(dragFrom, mouse - dragFrom).Abs() : null;

    public void Pick(IEnumerable<int> ids, bool voice = true)
    {
        Selected.Clear();
        Selected.AddRange(ids.Take(200));
        Aiming = Aim.None;
        BuildMenu = false;
        Changed?.Invoke();
        if (!voice || Selected.Count == 0) return;
        if (G.Get(Selected[0]) is Unit u && u.Owner == battle.Me) battle.Sounds?.Selected(u);
        else if (G.Get(Selected[0]) is { } b && b.Owner == battle.Me) battle.Sounds?.Play("select");
    }

    /// <summary>Sends an order to the rules, and lets whoever got it answer.</summary>
    public bool Issue(Command c, bool answer = true)
    {
        if (battle.Watching) return false;
        // Among others an order is carried out a little later, on every computer at once.
        bool ok = true;
        if (battle.Net != null) battle.Net.Order(c);
        else ok = G.Issue(battle.Me, c);
        if (ok && answer && c.Ids?.Length > 0 && G.Get(c.Ids[0]) is Unit u) battle.Sounds?.Ordered(u, c.T == "attack" || c.Attack);
        else if (ok && c.T is "rally" or "train" or "research" or "keep" or "trade") battle.Sounds?.Play("ack");
        Changed?.Invoke();
        return ok;
    }

    /// <summary>Goes on where the hands of another view of the same battle were.</summary>
    public void TakeOver(Controls old)
    {
        for (int i = 0; i < groups.Length; i++) groups[i] = old.groups[i];
        Pick(old.Selected.Where(id => G.Get(id) is { Dead: false }).ToList(), false);
    }

    // ---- finding what is under the pointer -------------------------------------------------------

    /// <summary>Whether a spell is being aimed that needs somebody under the pointer.</summary>
    public bool AtSomebody => Aiming == Aim.Spell && RuleData.Current.Spells[BuildType].Target != "ground";

    /// <summary>Whom an order is for that is about to be given: in a crowd, those are found first.</summary>
    Func<Unit, bool> Wanted
    {
        get
        {
            string to = Aiming == Aim.Attack ? "foe" : Aiming == Aim.Spell ? RuleData.Current.Spells[BuildType].Target : null;
            return to switch { "foe" => u => G.IsHostile(battle.Me, u.Owner), "friend" => u => G.IsAlly(u.Owner, battle.Me), _ => null };
        }
    }

    Entity At(Vector2 p)
    {
        var wanted = Wanted;
        Entity best = null;
        float near = 1e9f;
        var cam = battle.Rig.Camera;
        foreach (var u in G.Units)
        {
            if (!battle.Crowd.Looks.TryGetValue(u.Id, out var st) || !st.Seen || cam.IsPositionBehind(new Vector3(st.X, st.Y, st.Z))) continue;
            var foot = cam.UnprojectPosition(new Vector3(st.X, st.Y, st.Z));
            var shape = CrowdBase.ShapeOf(u);
            var head = cam.UnprojectPosition(new Vector3(st.X, st.Y + shape.Height, st.Z));
            float tall = foot.Y - head.Y;
            if (tall <= 0) continue; // far below the picture, where up looks like down
            var mid = (foot + head) / 2;
            float broad = shape.Size != null ? 0.62f : shape.Engine || shape.Mount ? 0.55f : 0.42f;
            float dx = Math.Abs(p.X - mid.X) / (tall * broad + 4), dy = Math.Abs(p.Y - mid.Y) / (tall * 0.62f + 4);
            if (dx > 1 || dy > 1) continue;
            float d = dx * dx + dy * dy + (wanted?.Invoke(u) == false ? 10 : 0);
            if (d < near)
            {
                near = d;
                best = u;
            }
        }
        if (best != null) return best;
        var g = battle.Rig.Ground(p);
        // What is tall reaches over the tiles behind it: look a little in front, too.
        foreach (float ahead in new[] { 0f, 0.8f, 1.5f })
        {
            var b = G.BuildingAt((int)MathF.Floor(g.X + Mathf.Sin(battle.Rig.Yaw) * ahead), (int)MathF.Floor(g.Z + Mathf.Cos(battle.Rig.Yaw) * ahead));
            if (b != null && battle.Knows(b) && (ahead == 0 || battle.Houses.Top(b) > ahead)) return b;
        }
        return null;
    }

    static readonly Vector2[] AROUND = [new(0, -12), new(12, 0), new(0, 12), new(-12, 0), new(0, 22), new(16, 16), new(-16, 16)];

    /// <summary>A stick is not as exact as a mouse: with a controller, somebody next to the pointer counts, too, if they may be meant.</summary>
    (Entity Who, Vector2 At) Near(Vector2 p, Func<Entity, bool> meant)
    {
        var e = At(p);
        if (Pad.At == null || (e != null && (Aiming == Aim.None || meant(e)))) return (e, p);
        foreach (var d in AROUND) if (At(p + d) is { } o && meant(o)) return (o, p + d);
        return (e, p);
    }

    /// <summary>Whom the order may be for that is being aimed. Everybody else is only in the way.</summary>
    bool Meant(Entity e) => Aiming switch
    {
        Aim.Attack or Aim.Blast => G.IsHostile(battle.Me, e.Owner),
        Aim.Harvest => e.Type == "goldmine" || (e.Type == "oilplatform" && e.Owner == battle.Me),
        Aim.Repair => G.CanRepair(battle.Me, e),
        Aim.Spell => e is Unit u && Wanted?.Invoke(u) == true,
        Aim.Rally => true,
        _ => false,
    };

    List<int> Within(Rect2 r)
    {
        var cam = battle.Rig.Camera;
        var list = new List<Unit>();
        foreach (var u in G.Units)
        {
            if (u.Owner != battle.Me || u.Hidden || !battle.Crowd.Looks.TryGetValue(u.Id, out var st) || cam.IsPositionBehind(new Vector3(st.X, st.Y, st.Z))) continue;
            if (r.Grow(4).HasPoint(cam.UnprojectPosition(new Vector3(st.X, st.Y + 0.45f, st.Z)))) list.Add(u);
        }
        // Soldiers and workers together: most likely the soldiers were meant.
        if (list.Exists(u => u.IsMilitary) && list.Exists(u => !u.IsMilitary)) list.RemoveAll(u => !u.IsMilitary);
        return list.OrderBy(u => u.Def.Hero ? 0 : u.Def.Spells.Length > 0 ? 1 : u.Type == "footman" ? 2 : 3).ThenBy(u => u.Id).Select(u => u.Id).ToList();
    }

    // ---- input -------------------------------------------------------------------------------------

    public override void _UnhandledInput(InputEvent e)
    {
        if (Off) return;
        if (e is InputEventMouseMotion m)
        {
            mouse = m.Position;
            if (panning) battle.Rig.Pan(-m.Relative, GetViewport().GetVisibleRect().Size.Y);
            if (maybeDrag && !dragging && mouse.DistanceTo(dragFrom) > 6) dragging = true;
        }
        else if (e is InputEventMouseButton b) Button(b);
        else if (e is InputEventKey { Pressed: true } k) Key(k);
    }

    void Button(InputEventMouseButton b)
    {
        mouse = b.Position;
        switch (b.ButtonIndex)
        {
            case MouseButton.WheelUp when b.Pressed:
                battle.Rig.Zoom(-0.12f);
                return;
            case MouseButton.WheelDown when b.Pressed:
                battle.Rig.Zoom(0.12f);
                return;
            case MouseButton.Middle:
                panning = b.Pressed;
                return;
            case MouseButton.Left when b.Pressed:
                if (Aiming == Aim.Build && Walling)
                {
                    wallFrom = Site(battle.Rig.Ground(b.Position));
                    return;
                }
                if (Aiming != Aim.None)
                {
                    Target(b.Position, b.ShiftPressed);
                    return;
                }
                maybeDrag = true;
                dragFrom = b.Position;
                return;
            case MouseButton.Left when wallFrom != null:
                LayWall(b.ShiftPressed);
                return;
            case MouseButton.Left:
                if (dragging)
                {
                    var ids = Within(Box.Value);
                    dragging = maybeDrag = false;
                    if (b.ShiftPressed) ids = Selected.Union(ids).ToList();
                    if (ids.Count > 0) Pick(ids);
                }
                else if (maybeDrag) Click(b.Position, b.ShiftPressed, b.CtrlPressed);
                maybeDrag = false;
                return;
            case MouseButton.Right when b.Pressed:
                if (Aiming != Aim.None)
                {
                    Cancel();
                    return;
                }
                Smart(b.Position, b.ShiftPressed);
                return;
        }
    }

    void Click(Vector2 p, bool shift, bool ctrl)
    {
        var e = Near(p, _ => true).Who;
        bool twice = clock - lastClick < 0.35 && e != null && e.Id == lastClicked;
        lastClick = clock;
        lastClicked = e?.Id ?? 0;
        if (e == null)
        {
            if (!shift && Selected.Count > 0) Pick([], false);
            return;
        }
        if ((twice || ctrl) && e is Unit u && u.Owner == battle.Me)
        {
            PickAlike(u);
            return;
        }
        if (shift && e is Unit && e.Owner == battle.Me && Mine.Count > 0)
        {
            Pick(Selected.Contains(e.Id) ? Selected.Where(i => i != e.Id).ToList() : Selected.Append(e.Id).ToList());
            return;
        }
        Pick([e.Id]);
    }

    /// <summary>Everybody in view who is of the same kind.</summary>
    void PickAlike(Unit u)
    {
        var view = GetViewport().GetVisibleRect();
        Pick(G.Units.Where(o => o.Owner == battle.Me && o.Type == u.Type && !o.Hidden && battle.Crowd.Looks.TryGetValue(o.Id, out var st) && view.HasPoint(battle.Rig.Camera.UnprojectPosition(new Vector3(st.X, st.Y, st.Z)))).Select(o => o.Id));
    }

    static readonly Color Go = new(0.3f, 1, 0.4f), Fight = new(1, 0.25f, 0.15f), Work = new(1, 0.8f, 0.25f);

    void Smart(Vector2 p, bool queue)
    {
        // Something close by is meant, but not one of our own on the way.
        var (e, at) = Near(p, o => o is not Unit || o.Owner != battle.Me);
        SmartAt(e, battle.Rig.Ground(at), queue);
    }

    public void SmartAt(Entity e, Vector3 at, bool queue)
    {
        int x = Math.Clamp((int)MathF.Floor(at.X), 0, G.Map.W - 1), y = Math.Clamp((int)MathF.Floor(at.Z), 0, G.Map.H - 1);
        if (House is { } b && b.Owner == battle.Me)
        {
            if (b.Def.Trains.Length == 0 || b.Constructing) return;
            Issue(new Command { T = "rally", Id = b.Id, X = x, Y = y, Target = e?.Id ?? 0 });
            battle.Marks.Note(at, Work);
            return;
        }
        var mine = Mine;
        if (mine.Count == 0) return;
        string kind = G.SmartKind(mine, x, y, e);
        if (!Issue(new Command { T = "smart", Ids = mine.Select(u => u.Id).ToArray(), X = x, Y = y, Target = e?.Id ?? 0, Queue = queue }, false)) return;
        battle.Sounds?.Ordered(mine[0], kind == "attack");
        var spot = e != null ? new Vector3((float)(e.Px / Util.TILE), 0, (float)(e.Py / Util.TILE)) : at;
        battle.Marks.Note(spot, kind == "attack" ? Fight : kind == "move" ? Go : Work, e is Building h ? h.Size * 1.3f : 0.9f);
    }

    /// <summary>The click after a button that asks where.</summary>
    void Target(Vector2 p, bool queue)
    {
        var at = battle.Rig.Ground(p);
        if (Aiming == Aim.Build)
        {
            var spot = Site(at);
            var u = Mine.FirstOrDefault(Builds);
            if (u == null)
            {
                Cancel();
                return;
            }
            if (Issue(new Command { T = "build", Ids = [Builder(spot).Id], Type = BuildType, X = spot.X, Y = spot.Y, Queue = queue }) && !queue) Cancel();
            return;
        }
        var (e, there) = Near(p, Meant);
        TargetAt(e, there == p ? at : battle.Rig.Ground(there), queue);
    }

    public void TargetAt(Entity e, Vector3 at, bool queue)
    {
        int x = Math.Clamp((int)MathF.Floor(at.X), 0, G.Map.W - 1), y = Math.Clamp((int)MathF.Floor(at.Z), 0, G.Map.H - 1);
        var ids = Mine.Select(u => u.Id).ToArray();
        bool hostile = e != null && G.IsHostile(battle.Me, e.Owner);
        switch (Aiming)
        {
            case Aim.Move:
                Issue(new Command { T = "move", Ids = ids, X = x, Y = y, Queue = queue });
                battle.Marks.Note(at, Go);
                break;
            case Aim.Attack when hostile:
                Issue(new Command { T = "attack", Ids = ids, Target = e.Id, Queue = queue });
                battle.Marks.Note(at, Fight);
                break;
            case Aim.Attack:
                Issue(new Command { T = "move", Ids = ids, X = x, Y = y, Attack = true, Queue = queue });
                battle.Marks.Note(at, Fight);
                break;
            case Aim.Patrol:
                Issue(new Command { T = "patrol", Ids = ids, X = x, Y = y, Queue = queue });
                battle.Marks.Note(at, Go);
                break;
            case Aim.Unload:
                Issue(new Command { T = "unload", Ids = ids, X = x, Y = y, Queue = queue });
                battle.Marks.Note(at, Go);
                break;
            case Aim.Blast:
                Issue(new Command { T = "blast", Ids = ids, X = x, Y = y, Queue = queue });
                battle.Marks.Note(at, Fight);
                break;
            case Aim.Ability:
                if (Issue(new Command { T = "cast", Ids = [Caster], X = x, Y = y, Queue = queue }, false) && G.Get(Caster) is Unit hero) battle.Sounds?.Say(Sounds.VoiceOf(hero.Faction, hero.Type), "cast", 1, true);
                battle.Marks.Note(at, Work, Radius * 2);
                break;
            case Aim.Spell:
                if (!Issue(new Command { T = "cast", Ids = [Caster], Spell = BuildType, X = x, Y = y, Target = e?.Id ?? 0, Queue = queue })) battle.Hud.Say("That does nothing there.");
                else battle.Marks.Note(at, Work, Math.Max(0.9f, Radius * 2));
                break;
            case Aim.Harvest when e?.Type is "oilplatform" or "oilpatch":
                SmartAt(e, at, queue);
                break;
            case Aim.Harvest:
                if (e?.Type == "goldmine") Issue(new Command { T = "gold", Ids = ids, Target = e.Id, Queue = queue });
                else Issue(new Command { T = "wood", Ids = ids, X = x, Y = y, Queue = queue });
                battle.Marks.Note(at, Work);
                break;
            case Aim.Repair:
                if (e == null || !Issue(new Command { T = "repair", Ids = ids, Target = e.Id, Queue = queue })) battle.Hud.Say("Nothing to mend there.");
                break;
            case Aim.Rally when House != null:
                Issue(new Command { T = "rally", Id = House.Id, X = x, Y = y, Target = e?.Id ?? 0 });
                battle.Marks.Note(at, Work);
                break;
        }
        if (!queue) Cancel();
    }

    /// <summary>Whoever of the picked workers is nearest and not at a site already.</summary>
    Unit Builder(Pt spot) => Mine.Where(u => Builds(u) && !u.Hidden).DefaultIfEmpty(Mine.First(Builds)).MinBy(u => Math.Abs(u.Tx - spot.X) + Math.Abs(u.Ty - spot.Y) + (u.Order?.Type == OrderType.Build ? 100 : 0));

    /// <summary>Platforms are built by tankers, everything else by workers.</summary>
    bool Builds(Unit u) => BuildType == "oilplatform" ? u.IsTanker : u.IsWorker;
    bool Walling => BuildType != null && G.Defs(battle.Me).Buildings.TryGetValue(BuildType, out var d) && d.Wall;
    Pt? wallFrom;

    /// <summary>The tiles of a straight line, each sharing a side with the next: src/util.js.</summary>
    static List<Pt> Line(Pt a, Pt b)
    {
        int w = Math.Abs(b.X - a.X), h = Math.Abs(b.Y - a.Y), sx = Math.Sign(b.X - a.X), sy = Math.Sign(b.Y - a.Y);
        var line = new List<Pt> { a };
        for (int i = 0, j = 0; i + j < w + h;)
        {
            if ((2 * i + 1) * h < (2 * j + 1) * w) i++;
            else j++;
            line.Add(new Pt(a.X + sx * i, a.Y + sy * j));
        }
        return line;
    }

    List<Pt> WallCells => Line(wallFrom ?? Site(battle.Rig.Ground(mouse)), Site(battle.Rig.Ground(mouse))).Take(40).ToList();

    void LayWall(bool queue)
    {
        var cells = WallCells;
        wallFrom = null;
        var workers = Mine.Where(u => u.IsWorker && !u.Hidden).ToList();
        if (workers.Count == 0) return;
        // Everybody takes a stretch of it.
        for (int i = 0; i < cells.Count; i++)
        {
            var c = cells[i];
            if (!G.CanPlace(BuildType, battle.Me, c.X, c.Y, workers[0]).Ok && G.UnitAt(c.X, c.Y) == null) continue;
            int k = i * workers.Count / cells.Count;
            bool first = !queue && (i == 0 || (i - 1) * workers.Count / cells.Count != k);
            if (!Issue(new Command { T = "build", Ids = [workers[k].Id], Type = BuildType, X = c.X, Y = c.Y, Queue = !first }, i == 0)) break;
        }
        if (!queue) Cancel();
    }

    Pt Site(Vector3 at)
    {
        if (BuildType == "oilplatform" && G.PatchAt((int)MathF.Floor(at.X), (int)MathF.Floor(at.Z)) is { } patch) return new Pt(patch.X, patch.Y);
        int s = G.Defs(battle.Me).Buildings[BuildType].Size;
        return new Pt((int)MathF.Round(at.X - s / 2f), (int)MathF.Round(at.Z - s / 2f));
    }

    public void Cancel()
    {
        if (Aiming == Aim.None && BuildMenu) BuildMenu = false;
        Aiming = Aim.None;
        wallFrom = null;
        Changed?.Invoke();
    }

    public void StartAim(Aim a, string build = null, int who = 0, float radius = 0)
    {
        Caster = who;
        Radius = radius;
        Aiming = a;
        BuildType = build;
        Changed?.Invoke();
    }

    // ---- what a controller has buttons for -----------------------------------------------------------

    public static bool Fights(Unit u) => u.Def.Damage > 0 && !u.IsBomb;

    /// <summary>Attack whatever is there, or whoever is met on the way there.</summary>
    public void Charge(Vector2 p, bool queue)
    {
        if (battle.Watching || !Mine.Exists(Fights)) return;
        StartAim(Aim.Attack);
        Target(p, queue);
        if (queue) Cancel();
    }

    /// <summary>Takes back whatever is going on: an aim, a page of the orders, the selection.</summary>
    public void StepBack()
    {
        if (Aiming != Aim.None || BuildMenu) Cancel();
        else Pick([], false);
    }

    public void PickAlike()
    {
        if (G.Get(Hover) is Unit u && u.Owner == battle.Me) PickAlike(u);
    }

    public void PickArmy()
    {
        var army = G.Units.Where(u => u.Owner == battle.Me && u.IsMilitary && !u.Hidden && !u.Dead).Select(u => u.Id).ToList();
        if (army.Count > 0) Pick(army);
        else battle.Hud.Say("No fighters yet.");
    }

    public void PickHall()
    {
        var own = G.Buildings.Where(b => b.Owner == battle.Me && !b.Dead).ToList();
        if ((own.Find(b => b.Type == "townhall") ?? own.FirstOrDefault()) is not { } hall) return;
        Pick([hall.Id]);
        Centre([hall.Id]);
    }

    /// <summary>Makes a group of whoever is picked, or picks it. Twice in a row also shows where it is.</summary>
    public void Group(int n, bool store, bool add = false)
    {
        if (store)
        {
            groups[n] = Mine.Select(u => u.Id).ToList();
            battle.Hud.Say($"Group {n}: {groups[n].Count}");
            return;
        }
        var ids = groups[n].Where(id => G.Get(id) is Unit { Dead: false }).ToList();
        if (ids.Count == 0) return;
        if (lastGroupKey == n && clock - lastGroup < 0.4) Centre(ids);
        else Pick(add ? Selected.Union(ids) : ids);
        lastGroup = clock;
        lastGroupKey = n;
    }

    /// <summary>Forgets a box or a line of wall that is being drawn.</summary>
    public void DropBox()
    {
        dragging = maybeDrag = false;
        wallFrom = null;
    }

    void Key(InputEventKey k)
    {
        var code = k.PhysicalKeycode != Godot.Key.None && k.Keycode is >= Godot.Key.Key0 and <= Godot.Key.Key9 ? k.Keycode : k.Keycode;
        if (code is >= Godot.Key.Key1 and <= Godot.Key.Key9)
        {
            Group((int)(code - Godot.Key.Key0), k.CtrlPressed, k.ShiftPressed);
            return;
        }
        if (k.Echo) return;
        switch (code)
        {
            case Godot.Key.Escape:
                if (Aiming != Aim.None || BuildMenu) Cancel();
                else if (!battle.Hud.Hotkey("Escape")) battle.Hud.Menu();
                return;
            case Godot.Key.F5:
                battle.Hud.QuickSave();
                return;
            case Godot.Key.Enter or Godot.Key.KpEnter when battle.Net != null:
                battle.Hud.Write();
                return;
            case Godot.Key.F10:
                battle.Hud.Menu();
                return;
            case Godot.Key.Space:
                if (Selected.Count > 0) Centre(Selected);
                return;
            case Godot.Key.Comma:
                battle.Rig.GoalYaw += Mathf.Pi / 4;
                return;
            case Godot.Key.Period:
                battle.Rig.GoalYaw -= Mathf.Pi / 4;
                return;
            case Godot.Key.Home:
                battle.Rig.GoalYaw = 0;
                return;
            case Godot.Key.I:
                NextIdle();
                return;
            case Godot.Key.N:
                battle.Hud.LookAtAlarm();
                return;
        }
        if (!k.CtrlPressed && !k.AltPressed) battle.Hud.Hotkey(OS.GetKeycodeString(code));
    }

    public List<Unit> Idle => G.Units.Where(u => u.Owner == battle.Me && u.IsWorker && u.IsIdle).ToList();

    public void NextIdle()
    {
        var list = Idle;
        if (list.Count == 0) return;
        var u = list[idleAt++ % list.Count];
        Pick([u.Id]);
        Centre([u.Id]);
    }

    public void Centre(List<int> ids)
    {
        float x = 0, z = 0;
        int n = 0;
        foreach (int id in ids)
        {
            if (G.Get(id) is not { } e) continue;
            x += (float)(e.Px / Util.TILE);
            z += (float)(e.Py / Util.TILE);
            n++;
        }
        if (n > 0) battle.Rig.CentreOn(x / n, z / n);
    }

    // ---- every frame ----------------------------------------------------------------------------------

    public void Update(float dt)
    {
        clock += dt;
        if (Off) return;
        int before = Selected.Count;
        Selected.RemoveAll(id => G.Get(id) is not { Dead: false } e || (e.Owner != battle.Me && e is Unit u && !battle.Sees(u)));
        if (Selected.Count != before) Changed?.Invoke();
        var size = GetViewport().GetVisibleRect().Size;
        mouse = Pad.At ?? GetViewport().GetMousePosition();
        var push = Vector2.Zero;
        if (!battle.Hud.Writing)
        {
            if (Input.IsKeyPressed(Godot.Key.Left)) push.X--;
            if (Input.IsKeyPressed(Godot.Key.Right)) push.X++;
            if (Input.IsKeyPressed(Godot.Key.Up)) push.Y--;
            if (Input.IsKeyPressed(Godot.Key.Down)) push.Y++;
        }
        if (!dragging && !panning && Pad.At == null && battle.Hud.EdgeScroll && GetWindow().HasFocus() && new Rect2(-4, -4, size.X + 8, size.Y + 8).HasPoint(mouse))
        {
            if (mouse.X < 3) push.X--;
            if (mouse.X > size.X - 4) push.X++;
            if (mouse.Y < 3) push.Y--;
            if (mouse.Y > size.Y - 4) push.Y++;
        }
        if (push != Vector2.Zero) battle.Rig.Pan(push.LimitLength(1) * dt * size.Y * 1.15f, size.Y);
        bool over = GetViewport().GuiGetHoveredControl() != null;
        Hover = over || dragging ? 0 : At(mouse)?.Id ?? 0;
        Ghost(over);
        battle.Hud.Pointer(over ? null : Hover != 0 ? G.Get(Hover) : null);
    }

    readonly List<(Node3D, List<MeshInstance3D>)> wallGhosts = [];

    void Ghost(bool over)
    {
        if (Aiming != Aim.Build || over)
        {
            if (ghost != null) ghost.Visible = false;
            foreach (var (n, _) in wallGhosts) n.Visible = false;
            if (!over && Radius > 0 && Aiming is Aim.Ability or Aim.Spell && Radius > 0)
            {
                var g = battle.Rig.Ground(mouse);
                battle.Marks.Show(new Vector3(MathF.Floor(g.X) + 0.5f, 0, MathF.Floor(g.Z) + 0.5f), Radius * 2);
            }
            return;
        }
        if (Walling)
        {
            if (ghost != null) ghost.Visible = false;
            var cells = WallCells;
            for (int i = 0; i < Math.Max(cells.Count, wallGhosts.Count); i++)
            {
                if (i == wallGhosts.Count)
                {
                    var (n, list, _) = Houses.Build(G.Players[battle.Me].Faction, BuildType, battle.Me, ghost: true);
                    foreach (var p in list) p.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
                    AddChild(n);
                    wallGhosts.Add((n, list));
                }
                var (node, bits) = wallGhosts[i];
                node.Visible = i < cells.Count;
                if (!node.Visible) continue;
                var c = cells[i];
                bool fits = G.CanPlace(BuildType, battle.Me, c.X, c.Y).Ok || G.UnitAt(c.X, c.Y) != null;
                node.Position = new Vector3(c.X + 0.5f, battle.Land.Height(c.X + 0.5f, c.Y + 0.5f), c.Y + 0.5f);
                foreach (var p in bits) p.SetInstanceShaderParameter("ghost", fits ? 1f : 2f);
            }
            return;
        }
        if (ghostType != BuildType)
        {
            ghost?.QueueFree();
            (ghost, ghostParts, _) = Houses.Build(G.Players[battle.Me].Faction, BuildType, battle.Me, ghost: true);
            ghostType = BuildType;
            foreach (var p in ghostParts) p.CastShadow = GeometryInstance3D.ShadowCastingSetting.Off;
            AddChild(ghost);
        }
        var u = Mine.FirstOrDefault(Builds);
        if (u == null)
        {
            Cancel();
            return;
        }
        var spot = Site(battle.Rig.Ground(mouse));
        int s = G.Defs(battle.Me).Buildings[BuildType].Size;
        var check = G.CanPlace(BuildType, battle.Me, spot.X, spot.Y, u);
        ghost.Visible = true;
        ghost.Position = new Vector3(spot.X + s / 2f, G.Defs(battle.Me).Buildings[BuildType].Site != null ? 0 : battle.Land.Height(spot.X + s / 2f, spot.Y + s / 2f), spot.Y + s / 2f);
        foreach (var p in ghostParts) p.SetInstanceShaderParameter("ghost", check.Ok || check.Units != null ? 1f : 2f);
    }
}
