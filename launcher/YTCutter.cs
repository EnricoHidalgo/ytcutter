// YTCutter.exe — sobe o servidor sem janela e mostra a interface numa janela própria (WebView2).
// Por ser janela do próprio .exe, fixar na barra de tarefas mantém o ícone do YTCutter.
// Sem o runtime do WebView2, cai para o Chrome/Edge em modo app com ícone na bandeja.
// Compilar: .\build.ps1   (usa o csc.exe que já vem no Windows)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

static class App
{
    public static readonly string Here = AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string Lib = Path.Combine(Here, @"launcher\lib");
    public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "YTCutter");
    static readonly string PortFile = Path.Combine(Data, "port");

    static Process server;
    public static int Port;

    [STAThread]
    static int Main(string[] args)
    {
        Directory.CreateDirectory(Data);
        // as DLLs do WebView2 moram em launcher\lib, não ao lado do .exe
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
        {
            string f = Path.Combine(Lib, new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(f) ? Assembly.LoadFrom(f) : null;
        };

        if (args.Length > 0 && args[0] == "--pick-folder")
        {
            // usado pelo servidor quando a interface está num navegador comum
            Application.EnableVisualStyles();
            using (var owner = new Form { TopMost = true, ShowInTaskbar = false, StartPosition = FormStartPosition.CenterScreen, Size = new Size(1, 1), Opacity = 0 })
            {
                owner.Show();
                owner.Activate();
                string p = FolderPicker.Pick(owner.Handle, args.Length > 1 ? args[1] : null);
                Console.Out.Write(p ?? "");
            }
            return 0;
        }

        if (args.Length > 0 && args[0] == "--uninstall") { Uninstall.Run(Array.IndexOf(args, "/S") > 0); return 0; }

        bool first;
        using (var mutex = new Mutex(true, "YTCutter.single-instance", out first))
        {
            var showSignal = new EventWaitHandle(false, EventResetMode.AutoReset, "YTCutter.show");
            if (!first) { showSignal.Set(); return 0; } // já aberto: só traz a janela para a frente

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (!StartServer()) return 1;
            try
            {
                if (WebHost.Available()) WebHost.Run(Port, showSignal);
                else BrowserFallback.Run(Port, showSignal);
            }
            finally { StopServer(); }
        }
        return 0;
    }

    static string FindNode()
    {
        string local = Path.Combine(Here, "bin", "node.exe");
        if (File.Exists(local)) return local;
        foreach (var dir in (Environment.GetEnvironmentVariable("PATH") ?? "").Split(';'))
        {
            try { string p = Path.Combine(dir.Trim(), "node.exe"); if (File.Exists(p)) return p; } catch { }
        }
        return null;
    }

    static bool StartServer()
    {
        string node = FindNode();
        string script = Path.Combine(Here, "server.js");
        if (node == null || !File.Exists(script))
        {
            MessageBox.Show(node == null
                ? "Não achei o Node. Rode o setup.ps1 ou instale o Node (nodejs.org)."
                : "Não achei o server.js ao lado do YTCutter.exe.", "YTCutter", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return false;
        }
        try { File.Delete(PortFile); } catch { }

        var psi = new ProcessStartInfo(node, "\"" + script + "\" --port-file \"" + PortFile + "\"")
        {
            WorkingDirectory = Here, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true,
        };
        psi.EnvironmentVariables["YTCUTTER_EXE"] = Application.ExecutablePath;
        server = Process.Start(psi);
        Job.Attach(server); // se o YTCutter.exe morrer, o Windows derruba o servidor junto

        var log = new StreamWriter(Path.Combine(Data, "server.log"), false) { AutoFlush = true };
        server.OutputDataReceived += (s, e) => { if (e.Data != null) lock (log) log.WriteLine(e.Data); };
        server.ErrorDataReceived += (s, e) => { if (e.Data != null) lock (log) log.WriteLine(e.Data); };
        server.BeginOutputReadLine();
        server.BeginErrorReadLine();

        for (int i = 0; i < 100; i++) // até 20 s
        {
            if (server.HasExited) break;
            if (File.Exists(PortFile) && int.TryParse(File.ReadAllText(PortFile).Trim(), out Port)) return true;
            Thread.Sleep(200);
        }
        MessageBox.Show("O servidor não subiu. Veja o log em:\n" + Path.Combine(Data, "server.log"), "YTCutter",
            MessageBoxButtons.OK, MessageBoxIcon.Error);
        StopServer();
        return false;
    }

    public static bool ServerAlive { get { return server != null && !server.HasExited; } }

    static void StopServer()
    {
        try { if (server != null && !server.HasExited) server.Kill(); } catch { }
        try { File.Delete(PortFile); } catch { }
    }

    // espera o sinal de uma segunda abertura e chama `show` na thread da interface
    public static void ListenShow(EventWaitHandle signal, Control ui, Action show)
    {
        var t = new Thread(() =>
        {
            while (true)
            {
                signal.WaitOne();
                try { ui.BeginInvoke(show); } catch { return; }
            }
        }) { IsBackground = true };
        t.Start();
    }
}

// ---------- janela com WebView2 ----------
static class WebHost
{
    public static bool Available()
    {
        try
        {
            if (!File.Exists(Path.Combine(App.Lib, "Microsoft.Web.WebView2.Core.dll"))) return false;
            return Probe();
        }
        catch { return false; }
    }

    // separado para que a DLL só seja carregada depois do AssemblyResolve
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static bool Probe()
    {
        Microsoft.Web.WebView2.Core.CoreWebView2Environment.SetLoaderDllFolderPath(App.Lib);
        return !string.IsNullOrEmpty(Microsoft.Web.WebView2.Core.CoreWebView2Environment.GetAvailableBrowserVersionString());
    }

    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    public static void Run(int port, EventWaitHandle showSignal)
    {
        var form = new MainForm(port);
        App.ListenShow(showSignal, form, () =>
        {
            if (form.WindowState == FormWindowState.Minimized) form.WindowState = FormWindowState.Normal;
            form.Activate();
        });
        Application.Run(form);
    }
}

class MainForm : Form
{
    readonly Microsoft.Web.WebView2.WinForms.WebView2 web;
    readonly int port;
    static readonly string BoundsFile = Path.Combine(App.Data, "window.txt");

    public MainForm(int port)
    {
        this.port = port;
        Text = "YTCutter";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        MinimumSize = new Size(900, 640);
        BackColor = Color.FromArgb(21, 22, 27);
        HandleCreated += (s, e) => TitleBar.Apply(Handle, true);
        RestoreBounds_();

        web = new Microsoft.Web.WebView2.WinForms.WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor };
        Controls.Add(web);
        Load += async (s, e) =>
        {
            try
            {
                var env = await Microsoft.Web.WebView2.Core.CoreWebView2Environment.CreateAsync(null, Path.Combine(App.Data, "webview"));
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = true;
                core.NewWindowRequested += (o, a) => { a.Handled = true; OpenExternal(a.Uri); };
                core.WebMessageReceived += OnMessage;
                core.DocumentTitleChanged += (o, a) => { Text = string.IsNullOrEmpty(core.DocumentTitle) ? "YTCutter" : core.DocumentTitle; };
                web.Source = new Uri("http://localhost:" + this.port + "/");
            }
            catch (Exception ex)
            {
                MessageBox.Show("Não deu para abrir a janela: " + ex.Message, "YTCutter", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        };
        FormClosing += (s, e) => SaveBounds();
    }

    // ponte com a interface: { id, type, ... } → { id, ... }
    void OnMessage(object sender, Microsoft.Web.WebView2.Core.CoreWebView2WebMessageReceivedEventArgs e)
    {
        var json = new JavaScriptSerializer();
        Dictionary<string, object> msg;
        try { msg = json.Deserialize<Dictionary<string, object>>(e.WebMessageAsJson); } catch { return; }
        object id, type, current;
        msg.TryGetValue("id", out id);
        msg.TryGetValue("type", out type);
        msg.TryGetValue("current", out current);
        if ((type as string) == "theme")
        {
            object dark; msg.TryGetValue("dark", out dark);
            TitleBar.Apply(Handle, dark is bool && (bool)dark);
            return;
        }
        if ((type as string) == "pickFolder")
        {
            string path = FolderPicker.Pick(Handle, current as string);
            web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new Dictionary<string, object> { { "id", id }, { "path", path } }));
        }
    }

    static void OpenExternal(string url)
    {
        if (url != null && (url.StartsWith("http://") || url.StartsWith("https://"))) try { Process.Start(url); } catch { }
    }

    void RestoreBounds_()
    {
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(1440, 940);
        try
        {
            var p = File.ReadAllText(BoundsFile).Split(',');
            var r = new Rectangle(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]));
            if (Array.Exists(Screen.AllScreens, sc => sc.WorkingArea.IntersectsWith(r)))
            {
                StartPosition = FormStartPosition.Manual;
                Bounds = r;
                if (p.Length > 4 && p[4] == "max") WindowState = FormWindowState.Maximized;
            }
        }
        catch { }
    }

    void SaveBounds()
    {
        try
        {
            var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            File.WriteAllText(BoundsFile, r.X + "," + r.Y + "," + r.Width + "," + r.Height + (WindowState == FormWindowState.Maximized ? ",max" : ""));
        }
        catch { }
    }
}

// barra de título no mesmo tom da interface (Windows 11; no 10 só o modo escuro)
static class TitleBar
{
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    public static void Apply(IntPtr hwnd, bool dark)
    {
        int on = dark ? 1 : 0;
        DwmSetWindowAttribute(hwnd, 20, ref on, 4);                       // DWMWA_USE_IMMERSIVE_DARK_MODE
        int caption = dark ? 0x1D1A19 : 0xFBFAFA;                          // COLORREF é 0x00BBGGRR: #191A1D / #FAFAFB
        int text = dark ? 0xF3EEEC : 0x201917;
        DwmSetWindowAttribute(hwnd, 35, ref caption, 4);                   // DWMWA_CAPTION_COLOR
        DwmSetWindowAttribute(hwnd, 36, ref text, 4);                      // DWMWA_TEXT_COLOR
    }
}

// ---------- plano B: navegador em modo app + bandeja ----------
static class BrowserFallback
{
    public static void Run(int port, EventWaitHandle showSignal)
    {
        Open(port);
        var menu = new ContextMenuStrip();
        menu.Items.Add("Abrir YTCutter", null, (s, e) => Open(port)).Font = new Font(menu.Font, FontStyle.Bold);
        menu.Items.Add(new ToolStripSeparator());
        var tray = new NotifyIcon
        {
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath),
            Text = "YTCutter (localhost:" + port + ")", ContextMenuStrip = menu, Visible = true,
        };
        menu.Items.Add("Sair", null, (s, e) => { tray.Visible = false; Application.Exit(); });
        tray.DoubleClick += (s, e) => Open(port);
        var ui = new Control(); ui.CreateControl();
        App.ListenShow(showSignal, ui, () => Open(port));
        Application.Run();
    }

    static void Open(int p)
    {
        string url = "http://localhost:" + p + "/";
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string lad = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] browsers = {
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(lad, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
        };
        foreach (var b in browsers)
        {
            if (!File.Exists(b)) continue;
            try { Process.Start(b, "--app=" + url + " --window-size=1440,960"); return; } catch { }
        }
        try { Process.Start(url); } catch { }
    }
}

// ---------- seletor de pasta moderno (IFileOpenDialog) ----------
static class FolderPicker
{
    [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")] class FileOpenDialogCom { }

    [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IFileDialog
    {
        [PreserveSig] int Show(IntPtr parent);
        void SetFileTypes(uint c, IntPtr spec);
        void SetFileTypeIndex(uint i);
        void GetFileTypeIndex(out uint i);
        void Advise(IntPtr events, out uint cookie);
        void Unadvise(uint cookie);
        void SetOptions(uint fos);
        void GetOptions(out uint fos);
        void SetDefaultFolder(IShellItem item);
        void SetFolder(IShellItem item);
        void GetFolder(out IShellItem item);
        void GetCurrentSelection(out IShellItem item);
        void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name);
        void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string name);
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
        void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string text);
        void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string label);
        void GetResult(out IShellItem item);
    }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItem
    {
        void BindToHandler(IntPtr pbc, ref Guid bhid, ref Guid riid, out IntPtr ppv);
        void GetParent(out IShellItem item);
        void GetDisplayName(uint sigdn, [MarshalAs(UnmanagedType.LPWStr)] out string name);
        void GetAttributes(uint mask, out uint attribs);
        void Compare(IShellItem other, uint hint, out int order);
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHCreateItemFromParsingName(string path, IntPtr pbc, ref Guid riid, out IShellItem item);

    public static string Pick(IntPtr owner, string start)
    {
        var dlg = (IFileDialog)new FileOpenDialogCom();
        try
        {
            dlg.SetOptions(0x20 | 0x40 | 0x800); // pastas, só sistema de arquivos, o caminho tem que existir
            dlg.SetTitle("Escolha onde salvar os arquivos");
            dlg.SetOkButtonLabel("Usar esta pasta");
            if (!string.IsNullOrEmpty(start) && Directory.Exists(start))
            {
                var iid = typeof(IShellItem).GUID;
                IShellItem folder;
                SHCreateItemFromParsingName(start, IntPtr.Zero, ref iid, out folder);
                dlg.SetFolder(folder);
            }
            if (dlg.Show(owner) != 0) return null; // cancelou
            IShellItem result;
            dlg.GetResult(out result);
            string path;
            result.GetDisplayName(0x80058000, out path); // SIGDN_FILESYSPATH
            return path;
        }
        catch { return null; }
        finally { Marshal.ReleaseComObject(dlg); }
    }
}

// ---------- desinstalação (chamada por Configurações > Aplicativos) ----------
static class Uninstall
{
    public static void Run(bool silent)
    {
        string installed = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\YTCutter");
        string here = App.Here.TrimEnd('\\');
        if (!silent && MessageBox.Show("Desinstalar o YTCutter?\n\nOs vídeos, GIFs e imagens que você salvou continuam onde estão.",
            "YTCutter", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;

        // fecha cópias abertas (o servidor cai junto)
        int me = Process.GetCurrentProcess().Id;
        foreach (var p in Process.GetProcessesByName("YTCutter"))
        {
            if (p.Id == me) continue;
            try { p.Kill(); p.WaitForExit(3000); } catch { }
        }

        foreach (var lnk in new[] {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "YTCutter.lnk"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "YTCutter.lnk") })
        {
            try { File.Delete(lnk); } catch { }
        }
        try { Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\YTCutter", false); } catch { }
        try { Directory.Delete(App.Data, true); } catch { }

 if (!silent) MessageBox.Show("O YTCutter foi desinstalado.", "YTCutter", MessageBoxButtons.OK, MessageBoxIcon.Information);

        // só apaga a pasta se for a instalação (nunca uma pasta de desenvolvimento);
        // espera este processo sair, porque o próprio .exe está dentro dela
        if (string.Equals(here, installed, StringComparison.OrdinalIgnoreCase))
        {
            Process.Start(new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q \"" + installed + "\"")
                { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
        }
    }
}

// Job object com "matar ao fechar": garante que o node não fica órfão.
static class Job
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string name);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int infoClass, ref ExtendedLimit info, int size);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

    [StructLayout(LayoutKind.Sequential)]
    struct BasicLimit
    {
        public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass, SchedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)] struct IoCounters { public ulong a, b, c, d, e, f; }
    [StructLayout(LayoutKind.Sequential)]
    struct ExtendedLimit
    {
        public BasicLimit Basic;
        public IoCounters Io;
        public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }

    static IntPtr handle;

    public static void Attach(Process p)
    {
        try
        {
            if (handle == IntPtr.Zero)
            {
                handle = CreateJobObject(IntPtr.Zero, null);
                var info = new ExtendedLimit();
                info.Basic.LimitFlags = 0x2000; // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE (leva o ffmpeg junto)
                SetInformationJobObject(handle, 9, ref info, Marshal.SizeOf(typeof(ExtendedLimit)));
            }
            AssignProcessToJobObject(handle, p.Handle);
        }
        catch { }
    }
}
