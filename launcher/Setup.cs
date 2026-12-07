// YTCutter-Setup.exe — instala o YTCutter para o usuário atual, sem pedir administrador.
// O pacote do app (app.zip) vai embutido como recurso; o release.ps1 monta tudo.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Setup
{
    public const string Version = "2.0.0";
    public static readonly string InstallDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\YTCutter");

    [STAThread]
    static int Main(string[] args)
    {
        // /S: instala sem janela (com atalho na área de trabalho) e sai
        if (Array.Exists(args, a => a == "/S" || a == "--silent"))
        {
            try { SetupForm.Extract(null); SetupForm.Shortcuts(true); SetupForm.Register(); return 0; }
            catch (Exception ex) { Console.Error.WriteLine(ex.Message); return 1; }
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SetupForm());
        return 0;
    }
}

class SetupForm : Form
{
    static readonly Color Bg = Color.FromArgb(21, 22, 27);
    static readonly Color Panel = Color.FromArgb(30, 32, 39);
    static readonly Color Text_ = Color.FromArgb(236, 237, 242);
    static readonly Color Muted = Color.FromArgb(160, 163, 177);
    static readonly Color Coral = Color.FromArgb(255, 112, 89);

    [System.Runtime.InteropServices.DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    readonly Label title, info, status;
    readonly CheckBox desktop;
    readonly ProgressBar bar;
    readonly Button action, cancel;
    bool done;

    public SetupForm()
    {
        Text = "Instalar YTCutter";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(520, 300);
        BackColor = Bg;
        ForeColor = Text_;
        Font = new Font("Segoe UI", 10f);
        HandleCreated += (s, e) =>
        {
            int on = 1, caption = 0x1B1615, text = 0xF2EDEC; // barra de título no mesmo tom do app (#15161B)
            DwmSetWindowAttribute(Handle, 20, ref on, 4);
            DwmSetWindowAttribute(Handle, 35, ref caption, 4);
            DwmSetWindowAttribute(Handle, 36, ref text, 4);
        };

        var logo = new PictureBox { Image = Icon.ExtractAssociatedIcon(Application.ExecutablePath).ToBitmap(), SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(32, 30, 40, 40) };
        title = new Label { Text = "YTCutter " + Setup.Version, Font = new Font("Segoe UI Semibold", 17f), AutoSize = true, Location = new Point(84, 28) };
        var sub = new Label { Text = "Cortar vídeos, fazer GIFs e JPEG XL no seu PC.", ForeColor = Muted, AutoSize = true, Location = new Point(86, 62) };
        info = new Label
        {
            Text = "Vai ser instalado em:\n" + Setup.InstallDir,
            ForeColor = Muted, Location = new Point(32, 104), Size = new Size(456, 44),
        };
        desktop = new CheckBox { Text = "Criar atalho na área de trabalho", Checked = true, AutoSize = true, Location = new Point(32, 156), ForeColor = Text_ };
        bar = new ProgressBar { Location = new Point(32, 196), Size = new Size(456, 8), Visible = false };
        status = new Label { ForeColor = Muted, Location = new Point(32, 210), Size = new Size(456, 22) };

        action = MakeButton("Instalar", Coral, Color.FromArgb(44, 13, 8), new Point(348, 248));
        cancel = MakeButton("Cancelar", Panel, Text_, new Point(228, 248));
        action.Click += (s, e) => { if (done) Launch(); else Install(); };
        cancel.Click += (s, e) => Close();
        AcceptButton = action;

        Controls.AddRange(new Control[] { logo, title, sub, info, desktop, bar, status, action, cancel });
    }

    static Button MakeButton(string text, Color back, Color fore, Point at)
    {
        var b = new Button
        {
            Text = text, BackColor = back, ForeColor = fore, FlatStyle = FlatStyle.Flat, Location = at, Size = new Size(140, 38),
            Font = new Font("Segoe UI Semibold", 10f), Cursor = Cursors.Hand,
        };
        b.FlatAppearance.BorderSize = 0;
        return b;
    }

    void Install()
    {
        // o app aberto trava os arquivos: fecha a cópia instalada antes de atualizar
        foreach (var p in Process.GetProcessesByName("YTCutter"))
        {
            try
            {
                if (p.MainModule.FileName.StartsWith(Setup.InstallDir, StringComparison.OrdinalIgnoreCase))
                {
                    if (MessageBox.Show("O YTCutter está aberto. Fechar para continuar?", "YTCutter", MessageBoxButtons.OKCancel) != DialogResult.OK) return;
                    p.CloseMainWindow(); if (!p.WaitForExit(4000)) p.Kill();
                }
            }
            catch { }
        }

        action.Enabled = false; cancel.Enabled = false; desktop.Enabled = false;
        bar.Visible = true; status.Text = "Instalando…";
        bool makeDesktop = desktop.Checked;

        var t = new Thread(() =>
        {
            try
            {
                Extract((pct, name) => BeginInvoke((Action)(() => { bar.Value = Math.Min(100, pct); status.Text = "Copiando " + name; })));
                Shortcuts(makeDesktop);
                Register();
                BeginInvoke((Action)Finished);
            }
            catch (Exception ex)
            {
                BeginInvoke((Action)(() =>
                {
                    status.Text = "";
                    MessageBox.Show("A instalação falhou: " + ex.Message, "YTCutter", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    action.Enabled = true; cancel.Enabled = true; desktop.Enabled = true;
                }));
            }
        }) { IsBackground = true };
        t.Start();
    }

    public static void Extract(Action<int, string> progress)
    {
        using (var res = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.zip"))
        using (var zip = new ZipArchive(res, ZipArchiveMode.Read))
        {
            // reinstalação: troca os arquivos do app, mas não toca nos dados do usuário (ficam em AppData\Local\YTCutter)
            foreach (var sub in new[] { "server", "dist", "launcher" })
            {
                string d = Path.Combine(Setup.InstallDir, sub);
                if (Directory.Exists(d)) Directory.Delete(d, true);
            }
            long total = 0, doneBytes = 0;
            foreach (var e in zip.Entries) total += e.Length;
            foreach (var e in zip.Entries)
            {
                string dest = Path.GetFullPath(Path.Combine(Setup.InstallDir, e.FullName));
                if (!dest.StartsWith(Setup.InstallDir, StringComparison.OrdinalIgnoreCase)) continue;
                if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(dest); continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                e.ExtractToFile(dest, true);
                doneBytes += e.Length;
                if (progress != null) progress(total > 0 ? (int)(doneBytes * 100 / total) : 100, e.Name);
            }
        }
    }

    public static void Shortcuts(bool desktop)
    {
        string exe = Path.Combine(Setup.InstallDir, "YTCutter.exe");
        string menu = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "YTCutter.lnk");
        MakeLink(menu, exe);
        string desk = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "YTCutter.lnk");
        if (desktop) MakeLink(desk, exe);
    }

    public static void MakeLink(string lnk, string target)
    {
        var type = Type.GetTypeFromProgID("WScript.Shell");
        object shell = Activator.CreateInstance(type);
        object link = type.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnk });
        var lt = link.GetType();
        lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { target });
        lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Path.GetDirectoryName(target) });
        lt.InvokeMember("IconLocation", BindingFlags.SetProperty, null, link, new object[] { target + ",0" });
        lt.InvokeMember("Description", BindingFlags.SetProperty, null, link, new object[] { "Cortar vídeos, fazer GIFs e JPEG XL" });
        lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
    }

    // aparece em Configurações > Aplicativos, com o botão Desinstalar
    public static void Register()
    {
        string exe = Path.Combine(Setup.InstallDir, "YTCutter.exe");
        long kb = 0;
        foreach (var f in new DirectoryInfo(Setup.InstallDir).GetFiles("*", SearchOption.AllDirectories)) kb += f.Length / 1024;
        using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\YTCutter"))
        {
            k.SetValue("DisplayName", "YTCutter");
            k.SetValue("DisplayVersion", Setup.Version);
            k.SetValue("Publisher", "Enrico Hidalgo");
            k.SetValue("DisplayIcon", exe + ",0");
            k.SetValue("InstallLocation", Setup.InstallDir);
            k.SetValue("UninstallString", "\"" + exe + "\" --uninstall");
            k.SetValue("URLInfoAbout", "https://github.com/EnricoHidalgo/ytcutter");
            k.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, kb), RegistryValueKind.DWord);
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        }
    }

    void Finished()
    {
        done = true;
        bar.Value = 100;
        status.Text = "Pronto. O YTCutter está no menu Iniciar" + (desktop.Checked ? " e na área de trabalho." : ".");
        action.Text = "Abrir o YTCutter";
        action.Enabled = true;
        cancel.Text = "Fechar"; cancel.Enabled = true;
    }

    void Launch()
    {
        try { Process.Start(new ProcessStartInfo(Path.Combine(Setup.InstallDir, "YTCutter.exe")) { WorkingDirectory = Setup.InstallDir }); } catch { }
        Close();
    }
}
