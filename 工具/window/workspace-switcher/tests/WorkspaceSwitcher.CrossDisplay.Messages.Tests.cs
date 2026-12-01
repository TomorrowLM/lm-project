using System;
using System.Collections.Generic;
using System.Drawing;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

internal sealed class CrossDisplayMessageForm : Form
{
    private readonly List<int> sizeStates = new List<int>();

    public string SizeStates
    {
        get { return String.Join(",", sizeStates); }
    }

    public void ClearSizeStates()
    {
        sizeStates.Clear();
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == 0x0005)
        {
            sizeStates.Add(message.WParam.ToInt32());
        }

        base.WndProc(ref message);
    }
}

internal static class CrossDisplayMessagesTests
{
    private const int SizeRestored = 0;
    private const int SizeMaximized = 2;

    [DllImport("user32.dll", EntryPoint = "SetThreadDpiAwarenessContext")]
    private static extern IntPtr SetThreadDpiAwarenessContext(IntPtr dpiContext);

    [DllImport("user32.dll")]
    private static extern bool IsZoomed(IntPtr window);

    private static int failures;

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length != 1)
        {
            Console.Error.WriteLine("Usage: WorkspaceSwitcher.CrossDisplay.Messages.Tests.exe <WorkspaceSwitcher.exe>");
            return 2;
        }

        IntPtr previousContext = SetThreadDpiAwarenessContext(new IntPtr(-4));
        if (previousContext == IntPtr.Zero)
        {
            Console.Error.WriteLine("SKIP: Per-Monitor-V2 thread DPI context is unavailable.");
            return 0;
        }

        try
        {
            Screen primary = null;
            Screen secondary = null;
            foreach (Screen screen in Screen.AllScreens)
            {
                if (screen.Primary) primary = screen;
                else if (secondary == null) secondary = screen;
            }

            if (primary == null || secondary == null)
            {
                Console.WriteLine("SKIP: Two active displays are required.");
                return 0;
            }

            TestMoveProducesRestoreAndMaximizeMessages(args[0], secondary, primary);
            TestMoveProducesRestoreAndMaximizeMessages(args[0], primary, secondary);
            return failures == 0 ? 0 : 1;
        }
        finally
        {
            SetThreadDpiAwarenessContext(previousContext);
        }
    }

    private static void TestMoveProducesRestoreAndMaximizeMessages(string executable, Screen source, Screen target)
    {
        using (CrossDisplayMessageForm form = new CrossDisplayMessageForm())
        {
            form.Text = "WorkspaceSwitcher cross-display render test";
            form.StartPosition = FormStartPosition.Manual;
            form.Bounds = new Rectangle(source.WorkingArea.Left + 80, source.WorkingArea.Top + 80, 560, 360);
            form.BackColor = Color.MediumSeaGreen;
            form.Show();
            Application.DoEvents();
            form.WindowState = FormWindowState.Maximized;
            Application.DoEvents();
            form.ClearSizeStates();

            Assembly assembly = Assembly.LoadFrom(executable);
            Type formType = assembly.GetType("WorkspaceSwitcher.App.WorkspaceForm", true);
            MethodInfo move = formType.GetMethod("MoveMaximizedWindowToDisplay", BindingFlags.NonPublic | BindingFlags.Static);
            object result = move.Invoke(null, new object[] { form.Handle, target, target.Bounds });
            Application.DoEvents();

            Screen actual = Screen.FromHandle(form.Handle);
            Assert((bool)result, "The display move reports success: " + source.DeviceName + " -> " + target.DeviceName);
            Assert(actual.DeviceName == target.DeviceName, "The window is on the requested display: " + target.DeviceName);
            Assert(IsZoomed(form.Handle), "The moved window remains maximized: " + target.DeviceName);
            Assert(HasRestoreBeforeMaximize(form.SizeStates),
                "The window receives restored and maximized size states: " + source.DeviceName + " -> " + target.DeviceName + " (" + form.SizeStates + ")");
        }
    }

    private static bool HasRestoreBeforeMaximize(string states)
    {
        string[] values = states.Split(new[] { ',' }, StringSplitOptions.RemoveEmptyEntries);
        int restoredIndex = -1;
        int maximizedIndex = -1;
        for (int index = 0; index < values.Length; index++)
        {
            int state;
            if (!Int32.TryParse(values[index], out state)) continue;
            if (state == SizeRestored && restoredIndex < 0) restoredIndex = index;
            if (state == SizeMaximized) maximizedIndex = index;
        }
        return restoredIndex >= 0 && maximizedIndex > restoredIndex;
    }

    private static void Assert(bool condition, string message)
    {
        if (!condition)
        {
            failures++;
            Console.WriteLine("FAIL " + message);
            return;
        }

        Console.WriteLine("PASS " + message);
    }
}
