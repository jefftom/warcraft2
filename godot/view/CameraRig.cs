// The camera of the current game, number for number: the same height, slant and reach.
using System;
using Godot;

namespace Kop;

/// <summary>What the camera sees, for leaving out what it doesn't.</summary>
public struct ViewCone
{
    Plane a, b, c, d, e;

    public ViewCone(Camera3D cam)
    {
        var p = cam.GetFrustum();
        (a, b, c, d, e) = (p[0], p[2], p[3], p[4], p[5]);
    }

    public readonly bool Holds(float x, float y, float z, float r)
    {
        var v = new Vector3(x, y, z);
        return b.DistanceTo(v) < r && c.DistanceTo(v) < r && d.DistanceTo(v) < r && e.DistanceTo(v) < r && a.DistanceTo(v) < r;
    }
}

public sealed partial class CameraRig : Node3D
{
    static readonly float PITCH = Mathf.DegToRad(56);
    public readonly Camera3D Camera = new() { Fov = 38, Near = 0.5f, Far = 160, KeepAspect = Camera3D.KeepAspectEnum.Height };
    public Vector3 Target;
    public float Distance = 25, GoalDistance = 25, Yaw, GoalYaw;
    public ViewCone View;
    readonly float w, h;
    float shake, clock;

    /// <summary>The ground trembles, more so close by.</summary>
    public void Shake(float much, Vector3 at) => shake = Math.Max(shake, much * Math.Clamp(1.4f - at.DistanceTo(Target) / 22, 0, 1));

    public CameraRig(int w, int h)
    {
        this.w = w;
        this.h = h;
        AddChild(Camera);
        Target = new Vector3(w / 2f, 0, h / 2f);
    }

    public override void _Ready()
    {
        Camera.MakeCurrent();
        Update(0);
    }

    public void Update(float dt)
    {
        float k = Math.Min(1, dt * 10);
        Distance += (GoalDistance - Distance) * k;
        Yaw += (GoalYaw - Yaw) * k;
        Target.X = Math.Clamp(Target.X, Math.Min(Distance * 0.32f, w / 2), Math.Max(w - Distance * 0.32f, w / 2));
        Target.Z = Math.Clamp(Target.Z, Math.Min(Distance * 0.22f, h / 2), Math.Max(h - Distance * 0.16f, h / 2));
        float back = Mathf.Cos(PITCH) * Distance;
        Camera.Position = Target + new Vector3(Mathf.Sin(Yaw) * back, Mathf.Sin(PITCH) * Distance, Mathf.Cos(Yaw) * back);
        Camera.LookAt(Target, Vector3.Up);
        clock += dt;
        shake = Math.Max(0, shake - dt * 0.8f);
        if (shake > 0) Camera.Position += new Vector3(Mathf.Sin(clock * 61), Mathf.Sin(clock * 47 + 1), Mathf.Sin(clock * 53 + 2)) * shake * 0.35f;
        View = new ViewCone(Camera);
    }

    public void CentreOn(float x, float z) => Target = new Vector3(x, 0, z);

    /// <summary>Moves the view by so many pixels of the screen.</summary>
    public void Pan(Vector2 px, float screenHeight)
    {
        float k = 2 * Mathf.Tan(Mathf.DegToRad(Camera.Fov) / 2) * Distance / screenHeight;
        float right = px.X * k, down = px.Y * k / Mathf.Sin(PITCH);
        float s = Mathf.Sin(Yaw), c = Mathf.Cos(Yaw);
        Target += new Vector3(right * c + down * s, 0, down * c - right * s);
    }

    public void Zoom(float by) => GoalDistance = Math.Clamp(GoalDistance * Mathf.Exp(by), 11, 44);

    /// <summary>The spot on the ground under a point of the screen.</summary>
    public Vector3 Ground(Vector2 screen)
    {
        var from = Camera.ProjectRayOrigin(screen);
        var way = Camera.ProjectRayNormal(screen);
        return way.Y >= -0.001f ? Target : from + way * (-from.Y / way.Y);
    }
}
