// Emblemancer's Windows shell: one window, the built-in UI files, saving to disk, and updates.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use include_dir::{include_dir, Dir};
use sha2::{Digest, Sha256};
use std::{borrow::Cow, fs, io::Read, path::{Path, PathBuf}, process::Command, thread, time::{Duration, Instant}};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy},
    window::{Icon, WindowBuilder},
};
use wry::{http::{Request, Response}, WebContext, WebViewBuilder};

static UI: Dir = include_dir!("$CARGO_MANIFEST_DIR/ui");
const REPO: &str = "invictus-1/emblemancer";
const VERSION: &str = env!("CARGO_PKG_VERSION");
const CSP: &str = "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; base-uri 'none'; form-action 'none'";
type Res<T> = Result<T, String>;

enum Msg { Quit, Title(String) }

fn err<E: std::fmt::Display>(e: E) -> String { e.to_string() }
fn saves() -> PathBuf { dirs::document_dir().unwrap_or_else(|| PathBuf::from(".")).join("Emblemancer") }
fn exports() -> PathBuf { dirs::picture_dir().unwrap_or_else(|| PathBuf::from(".")).join("Emblemancer") }

// "doc/abc123" -> Documents\Emblemancer\doc\abc123.json. Anything unusual is refused.
fn key_path(key: &str) -> Res<PathBuf> {
    let (dir, id) = key.split_once('/').ok_or("bad key")?;
    let fine = ["meta", "doc", "stamp", "old", "settings"].contains(&dir) && !id.is_empty() && id.len() < 64 && id.bytes().all(|b| b.is_ascii_alphanumeric());
    if fine { Ok(saves().join(dir).join(format!("{id}.json"))) } else { Err("bad key".into()) }
}
// Write to a temporary file first, so a crash or power cut can never leave half a drawing.
fn write_safe(path: &Path, data: &[u8]) -> Res<()> {
    fs::create_dir_all(path.parent().ok_or("bad path")?).map_err(err)?;
    let tmp = path.with_extension("tmp");
    let mut f = fs::File::create(&tmp).map_err(err)?;
    std::io::Write::write_all(&mut f, data).map_err(err)?;
    f.sync_all().map_err(err)?;
    drop(f);
    fs::rename(&tmp, path).map_err(err)
}
fn unescape(s: &str) -> String {
    let (b, mut out, mut i) = (s.as_bytes(), Vec::new(), 0);
    while i < b.len() {
        let hex = if b[i] == b'%' { s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok()) } else { None };
        match hex { Some(v) => { out.push(v); i += 3 } None => { out.push(b[i]); i += 1 } }
    }
    String::from_utf8_lossy(&out).into_owned()
}
fn export_path(name: &str) -> Res<PathBuf> {
    let n = unescape(name);
    let ext_ok = [".jpg", ".png", ".svg", ".gif", ".webm", ".mp4"].iter().any(|e| n.ends_with(e));
    if !ext_ok || n.chars().any(|c| c.is_control() || "<>:\"/\\|?*".contains(c)) { return Err("that name cannot be used".into()); }
    Ok(exports().join(n))
}

// ---------- log: a diary for finding mistakes. It stays on this PC ----------
fn log_path() -> PathBuf { saves().join("log.txt") }
fn write_log(text: &str) {
    let p = log_path();
    let _ = fs::create_dir_all(saves());
    if fs::metadata(&p).is_ok_and(|m| m.len() > 200_000) { let _ = fs::rename(&p, p.with_extension("old.txt")); } // never more than two small files
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(&p) { let _ = std::io::Write::write_all(&mut f, text.as_bytes()); }
}

// ---------- updates: newest GitHub release ----------
struct Release { version: String, url: String, sha: String }
fn latest() -> Res<Release> {
    let body = match ureq_agent().get(format!("https://api.github.com/repos/{REPO}/releases/latest")).header("User-Agent", "Emblemancer").call() {
        Ok(mut r) => r.body_mut().read_to_string().map_err(err)?,
        Err(ureq::Error::StatusCode(404)) => return Err("No updates have been published yet.".into()),
        Err(_) => return Err("The update page could not be reached. Check the internet and try again.".into()),
    };
    let j: serde_json::Value = serde_json::from_str(&body).map_err(err)?;
    let version = j["tag_name"].as_str().unwrap_or("").trim_start_matches('v').to_string();
    let a = j["assets"].as_array().and_then(|a| a.iter().find(|a| a["name"] == "Emblemancer.exe")).ok_or("The update has no app file yet.")?;
    let url = a["browser_download_url"].as_str().unwrap_or("").to_string();
    let sha = a["digest"].as_str().and_then(|d| d.strip_prefix("sha256:")).ok_or("The update cannot be checked for safety.")?.to_string();
    if !url.starts_with(&format!("https://github.com/{REPO}/releases/download/")) { return Err("The update came from the wrong place.".into()); }
    Ok(Release { version, url, sha })
}
fn ureq_agent() -> ureq::Agent {
    let tls = ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build();
    ureq::Agent::config_builder().tls_config(tls).timeout_connect(Some(Duration::from_secs(12))).timeout_global(Some(Duration::from_secs(300))).build().into()
}
fn newer(a: &str, b: &str) -> bool {
    let p = |s: &str| s.split('.').map(|n| n.parse::<u32>().unwrap_or(0)).collect::<Vec<_>>();
    p(a) > p(b)
}
fn check() -> Res<String> {
    let r = latest()?;
    Ok(serde_json::json!({ "current": VERSION, "latest": r.version, "newer": newer(&r.version, VERSION) }).to_string())
}
fn install() -> Res<String> {
    let r = latest()?;
    if !newer(&r.version, VERSION) { return Err("You already have the newest version.".into()); }
    let mut data = Vec::new();
    ureq_agent().get(&r.url).header("User-Agent", "Emblemancer").call().map_err(err)?.body_mut().as_reader().take(200_000_000).read_to_end(&mut data).map_err(err)?;
    let sha: String = Sha256::digest(&data).iter().map(|b| format!("{b:02x}")).collect();
    if sha != r.sha { return Err("The download was damaged, so nothing was changed. Try again.".into()); }
    let exe = std::env::current_exe().map_err(err)?;
    let (new, old) = (exe.with_extension("new"), exe.with_extension("old"));
    fs::write(&new, &data).map_err(|_| "Windows will not let the app change itself in this folder. Move it to the Desktop and try again.")?;
    let _ = fs::remove_file(&old);
    fs::rename(&exe, &old).map_err(err)?; // Windows allows renaming a running program
    if let Err(e) = fs::rename(&new, &exe) { let _ = fs::rename(&old, &exe); return Err(err(e)); }
    Ok("ok".into())
}

// ---------- requests from the UI ----------
type Reply = Response<Cow<'static, [u8]>>;
fn reply(code: u16, kind: &str, body: impl Into<Cow<'static, [u8]>>) -> Reply {
    Response::builder().status(code).header("Content-Type", kind).header("Content-Security-Policy", CSP).header("Cache-Control", "no-store").body(body.into()).unwrap()
}
fn api(cmd: &str, arg: &str, body: &[u8], px: &EventLoopProxy<Msg>) -> Res<Option<Vec<u8>>> {
    let text = |s: String| Ok(Some(s.into_bytes()));
    match cmd {
        "kv" => match fs::read(key_path(arg)?) { Ok(v) => Ok(Some(v)), Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None), Err(e) => Err(err(e)) },
        "put" => {
            let p = key_path(arg)?;
            if arg.starts_with("doc/") && p.exists() { let _ = fs::copy(&p, p.with_extension("bak")); }
            write_safe(&p, body)?;
            text("ok".into())
        }
        "del" => { let p = key_path(arg)?; let _ = fs::remove_file(p.with_extension("bak")); if p.exists() { fs::remove_file(p).map_err(err)?; } text("ok".into()) }
        "list" => {
            key_path(&format!("{arg}/x"))?;
            let mut out: Vec<String> = Vec::new();
            for f in fs::read_dir(saves().join(arg)).into_iter().flatten().flatten() {
                if f.path().extension().is_some_and(|e| e == "json") { if let Ok(s) = fs::read_to_string(f.path()) { if s.starts_with('{') && s.ends_with('}') { out.push(s); } } }
            }
            text(format!("[{}]", out.join(",")))
        }
        "export" => { write_safe(&export_path(arg)?, body)?; text("Pictures \u{203a} Emblemancer".into()) }
        "reveal" => {
            let p = export_path(arg)?;
            let mut c = Command::new("explorer");
            #[cfg(windows)]
            std::os::windows::process::CommandExt::raw_arg(&mut c, if p.exists() { format!("/select,\"{}\"", p.display()) } else { format!("\"{}\"", exports().display()) });
            c.spawn().map_err(err)?;
            text("ok".into())
        }
        "log" => { write_log(&String::from_utf8_lossy(body)); text("ok".into()) }
        "readlog" => { let old = fs::read_to_string(log_path().with_extension("old.txt")).unwrap_or_default(); text(old + &fs::read_to_string(log_path()).unwrap_or_default()) }
        "showlog" => {
            let mut c = Command::new("explorer");
            #[cfg(windows)]
            std::os::windows::process::CommandExt::raw_arg(&mut c, format!("/select,\"{}\"", log_path().display()));
            c.spawn().map_err(err)?;
            text("ok".into())
        }
        "version" => text(VERSION.into()),
        "check" => text(check()?),
        "install" => text(install()?),
        "restart" => { Command::new(std::env::current_exe().map_err(err)?).spawn().map_err(err)?; let _ = px.send_event(Msg::Quit); text("ok".into()) }
        "quit" => { let _ = px.send_event(Msg::Quit); text("ok".into()) }
        _ => Ok(None),
    }
}
fn handle(req: Request<Vec<u8>>, px: &EventLoopProxy<Msg>) -> Reply {
    let path = req.uri().path().trim_start_matches('/');
    if let Some(rest) = path.strip_prefix("api/") {
        let (cmd, arg) = rest.split_once('/').unwrap_or((rest, ""));
        return match api(cmd, arg, req.body(), px) { Ok(Some(b)) => reply(200, "text/plain; charset=utf-8", b), Ok(None) => reply(404, "text/plain", &b""[..]), Err(e) => reply(500, "text/plain; charset=utf-8", e.into_bytes()) };
    }
    let path = if path.is_empty() { "index.html" } else { path };
    let kind = match path.rsplit('.').next() { Some("html") => "text/html; charset=utf-8", Some("js") => "text/javascript; charset=utf-8", Some("css") => "text/css; charset=utf-8", Some("svg") => "image/svg+xml", Some("wasm") => "application/wasm", Some("woff") => "font/woff", Some("woff2") => "font/woff2", _ => "application/octet-stream" };
    match UI.get_file(path) { Some(f) => reply(200, kind, f.contents()), None => reply(404, "text/plain", &b""[..]) }
}

// If the page engine ever crashes, load the page again. The UI then reopens the drawing, which was saved half a second after the last change.
#[cfg(windows)]
fn watch(view: &wry::WebView) {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, ProcessFailedEventHandler};
    use wry::WebViewExtWindows;
    let born = Instant::now();
    let handler = ProcessFailedEventHandler::create(Box::new(move |page, args| {
        let (Some(page), Some(args)) = (page, args) else { return Ok(()) };
        let mut kind = COREWEBVIEW2_PROCESS_FAILED_KIND::default();
        unsafe {
            args.ProcessFailedKind(&mut kind)?;
            write_log(&format!("   ERROR a part of the page engine stopped (kind {}), {} s after the start\n", kind.0, born.elapsed().as_secs()));
            if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED { page.Reload()?; }
        }
        if kind == COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED {
            if born.elapsed() > Duration::from_secs(20) { if let Ok(exe) = std::env::current_exe() { let _ = Command::new(exe).spawn(); } } // never restart over and over
            std::process::exit(1);
        }
        Ok(())
    }));
    let mut token = 0;
    unsafe { let _ = view.controller().CoreWebView2().and_then(|p| p.add_ProcessFailed(&handler, &mut token)); }
}

fn main() {
    if let Ok(exe) = std::env::current_exe() { // left over from the last update
        thread::spawn(move || for _ in 0..20 { let o = exe.with_extension("old"); if !o.exists() || fs::remove_file(o).is_ok() { break; } thread::sleep(Duration::from_millis(500)); });
    }
    let events = EventLoopBuilder::<Msg>::with_user_event().build();
    let icon = Icon::from_rgba(include_bytes!("../assets/icon.rgba").to_vec(), 64, 64).ok();
    let window = WindowBuilder::new().with_title("Emblemancer").with_inner_size(LogicalSize::new(1360.0, 820.0)).with_min_inner_size(LogicalSize::new(980.0, 620.0)).with_maximized(true).with_window_icon(icon).with_background_color((8, 11, 9, 255)).build(&events).expect("window");
    let mut ctx = WebContext::new(dirs::data_local_dir().map(|d| d.join("Emblemancer")));
    let (px, named) = (events.create_proxy(), events.create_proxy());
    let view = WebViewBuilder::new_with_web_context(&mut ctx)
        .with_background_color((8, 11, 9, 255))
        .with_asynchronous_custom_protocol("emb".into(), move |_, req, res| { let px = px.clone(); thread::spawn(move || res.respond(handle(req, &px))); })
        .with_navigation_handler(|u| u.starts_with("http://emb.localhost/") || u.starts_with("emb://localhost"))
        .with_document_title_changed_handler(move |t| { let _ = named.send_event(Msg::Title(t)); })
        .with_hotkeys_zoom(false)
        .with_devtools(cfg!(debug_assertions))
        .with_url("emb://localhost/")
        .build(&window);
    let view = match view {
        Ok(v) => v,
        Err(_) => { let _ = Command::new("cmd").args(["/c", "start", "https://go.microsoft.com/fwlink/p/?LinkId=2124703"]).spawn(); return; } // very old Windows: opens Microsoft's WebView2 installer
    };
    #[cfg(windows)]
    watch(&view);
    events.run(move |e, _, flow| {
        let _keep = (&window, &ctx);
        *flow = ControlFlow::Wait;
        match e {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                // A slow write is not permission to discard the drawing. The page
                // sends Quit only after saving, or immediately during startup.
                if view.evaluate_script("window.flushAndQuit ? window.flushAndQuit() : fetch('/api/quit', {method:'POST'})").is_err() {
                    write_log("   ERROR could not ask the page to finish saving\n");
                }
            }
            Event::UserEvent(Msg::Quit) => *flow = ControlFlow::Exit,
            Event::UserEvent(Msg::Title(t)) => if t == "Emblemancer" || t == "Pixelmancer" { window.set_title(&t) },
            _ => {},
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn versions() { assert!(newer("1.0.1", "1.0.0") && newer("1.10.0", "1.9.9") && !newer("1.0.0", "1.0.0") && !newer("0.9", "1.0.0")); }
    #[test]
    fn keys() { assert!(key_path("doc/abc1").is_ok()); for k in ["doc/../x", "doc/a.b", "bad/abc", "doc/", "doc\\x"] { assert!(key_path(k).is_err(), "{k}"); } }
    #[test]
    fn names() { for k in ["Loop.gif", "Loop.webm"] { assert!(export_path(k).unwrap().ends_with(k)); } assert!(export_path("My%20Clan.png").unwrap().ends_with("My Clan.png")); for k in ["..%2Fx.png", "a.exe", "C%3A%5Cx.png"] { assert!(export_path(k).is_err(), "{k}"); } }
}
