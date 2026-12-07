fn main() {
    println!("cargo:rerun-if-changed=ui");
    println!("cargo:rerun-if-changed=assets");
    winresource::WindowsResource::new().set_icon("assets/icon.ico").set("ProductName", "Emblemancer").set("FileDescription", "Emblemancer").compile().expect("icon");
}
