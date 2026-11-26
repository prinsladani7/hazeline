using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;

namespace HazeLineLauncher
{
    internal static class Program
    {
        private static Process _serverProcess;

        private static int Main(string[] args)
        {
            bool checkOnly = Array.Exists(args, a => a == "--check");
            bool noBrowser = Array.Exists(args, a => a == "--no-browser");

            string rootDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');
            Directory.SetCurrentDirectory(rootDir);

            Console.Title = "HazeLine — Winter Smog & Clean-Air Assistant";
            Console.WriteLine("==================================================");
            Console.WriteLine("  HazeLine — Winter Smog & Clean-Air Observatory  ");
            Console.WriteLine("==================================================");
            Console.WriteLine("Project folder: " + rootDir);

            if (!VerifyNodeAvailable())
            {
                Console.ForegroundColor = ConsoleColor.Red;
                Console.WriteLine("ERROR: Node.js is not installed or not on PATH.");
                Console.ResetColor();
                Console.WriteLine("Install Node.js 20+ from https://nodejs.org and try again.");
                PauseIfInteractive(checkOnly);
                return 1;
            }

            string nodeModules = Path.Combine(rootDir, "node_modules");
            if (!Directory.Exists(nodeModules))
            {
                Console.WriteLine("\nInstalling dependencies (first run)...");
                if (RunCmd("npm install", rootDir) != 0)
                {
                    Console.WriteLine("ERROR: npm install failed.");
                    PauseIfInteractive(checkOnly);
                    return 1;
                }
            }

            string serverEntry = Path.Combine(rootDir, "dist", "server", "server", "index.js");
            string clientEntry = Path.Combine(rootDir, "dist", "client", "index.html");
            if (!File.Exists(serverEntry) || !File.Exists(clientEntry))
            {
                Console.WriteLine("\nBuilding HazeLine production bundle...");
                if (RunCmd("npm run build", rootDir) != 0)
                {
                    Console.WriteLine("ERROR: npm run build failed.");
                    PauseIfInteractive(checkOnly);
                    return 1;
                }
            }

            int port = ReadPortFromEnv(Path.Combine(rootDir, ".env"));
            string url = "http://localhost:" + port;
            string healthUrl = "http://127.0.0.1:" + port + "/api/health";

            if (checkOnly)
            {
                Console.WriteLine("CHECK_OK port=" + port + " serverEntry=present clientEntry=present");
                return 0;
            }

            if (IsHealthOk(healthUrl))
            {
                Console.WriteLine("\nHazeLine is already running at " + url);
                if (!noBrowser)
                {
                    OpenBrowser(url);
                }
                return 0;
            }

            Console.CancelKeyPress += (sender, e) =>
            {
                e.Cancel = true;
                StopServer();
            };

            Console.WriteLine("\nStarting HazeLine server on " + url + " ...");
            Console.WriteLine("Keep this window open while using HazeLine. Press Ctrl+C to stop.\n");

            var psi = new ProcessStartInfo
            {
                FileName = "node",
                Arguments = "\"" + serverEntry + "\"",
                WorkingDirectory = rootDir,
                UseShellExecute = false
            };
            psi.EnvironmentVariables["NODE_ENV"] = "production";
            psi.EnvironmentVariables["PORT"] = port.ToString();

            _serverProcess = Process.Start(psi);
            if (_serverProcess == null)
            {
                Console.WriteLine("ERROR: Failed to start Node.js server process.");
                PauseIfInteractive(false);
                return 1;
            }

            if (!noBrowser)
            {
                var browserThread = new Thread(() =>
                {
                    for (int i = 0; i < 40; i++)
                    {
                        if (_serverProcess == null || _serverProcess.HasExited) return;
                        if (IsHealthOk(healthUrl))
                        {
                            OpenBrowser(url);
                            return;
                        }
                        Thread.Sleep(400);
                    }
                });
                browserThread.IsBackground = true;
                browserThread.Start();
            }

            _serverProcess.WaitForExit();
            int exitCode = _serverProcess.ExitCode;
            if (exitCode != 0)
            {
                Console.WriteLine("\nServer exited with code " + exitCode + ".");
                PauseIfInteractive(false);
            }
            return exitCode;
        }

        private static bool VerifyNodeAvailable()
        {
            try
            {
                var p = Process.Start(new ProcessStartInfo
                {
                    FileName = "node",
                    Arguments = "-v",
                    UseShellExecute = false,
                    RedirectStandardOutput = true,
                    RedirectStandardError = true,
                    CreateNoWindow = true
                });
                if (p == null) return false;
                p.WaitForExit(5000);
                return p.ExitCode == 0;
            }
            catch
            {
                return false;
            }
        }

        private static int RunCmd(string command, string workingDir)
        {
            var p = Process.Start(new ProcessStartInfo
            {
                FileName = "cmd.exe",
                Arguments = "/c " + command,
                WorkingDirectory = workingDir,
                UseShellExecute = false
            });
            if (p == null) return 1;
            p.WaitForExit();
            return p.ExitCode;
        }

        private static int ReadPortFromEnv(string envPath)
        {
            try
            {
                if (!File.Exists(envPath)) return 3000;
                foreach (string rawLine in File.ReadAllLines(envPath))
                {
                    string line = rawLine.Trim();
                    if (line.StartsWith("#") || !line.StartsWith("PORT=")) continue;
                    int parsed;
                    if (int.TryParse(line.Substring(5).Trim(), out parsed) && parsed > 0 && parsed < 65536)
                    {
                        return parsed;
                    }
                }
            }
            catch
            {
                // Default to 3000 if .env cannot be read
            }
            return 3000;
        }

        private static bool IsHealthOk(string healthUrl)
        {
            try
            {
                var req = (HttpWebRequest)WebRequest.Create(healthUrl);
                req.Timeout = 1200;
                using (var resp = (HttpWebResponse)req.GetResponse())
                {
                    return (int)resp.StatusCode == 200;
                }
            }
            catch
            {
                return false;
            }
        }

        private static void OpenBrowser(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = url,
                    UseShellExecute = true
                });
            }
            catch
            {
                Console.WriteLine("Open your browser to: " + url);
            }
        }

        private static void StopServer()
        {
            try
            {
                if (_serverProcess != null && !_serverProcess.HasExited)
                {
                    _serverProcess.Kill();
                }
            }
            catch
            {
                // Ignore if already exited
            }
        }

        private static void PauseIfInteractive(bool skip)
        {
            if (skip) return;
            Console.WriteLine("\nPress any key to close...");
            try { Console.ReadKey(true); } catch { }
        }
    }
}
