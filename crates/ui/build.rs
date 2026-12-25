fn main() {
    #[cfg(target_os = "windows")]
    {
        println!("cargo:rerun-if-changed=assets/weewly.ico");
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/weewly.ico");
        res.set("ProductName", "weewlywall");
        res.set(
            "FileDescription",
            "weewlywall — Windows Live Wallpaper Engine",
        );
        if let Err(err) = res.compile() {
            println!("cargo:warning=winresource skipped: {err}");
        }
    }
}
