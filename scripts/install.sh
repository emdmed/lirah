#!/bin/bash
# Nevo Terminal Installation Script
# Usage: curl -fsSL https://raw.githubusercontent.com/emdmed/lirah/main/scripts/install.sh | bash
# Dev channel (prereleases too): curl -fsSL .../install.sh | LIRAH_CHANNEL=dev bash  (LIRAH_CHANNEL=stable switches back)
# Local build: LIRAH_SOURCE=/path/to/checkout bash scripts/install.sh  (builds that tree as it is, no clone)
# Note: This script requires bash (not sh/dash) due to bashisms like pipefail

set -euo pipefail

REPO="emdmed/lirah"
APP_NAME="lirah"
DISPLAY_NAME="Lirah"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

info() {
    printf "${GREEN}[INFO]${NC} %s\n" "$1"
}

warn() {
    printf "${YELLOW}[WARN]${NC} %s\n" "$1"
}

error() {
    printf "${RED}[ERROR]${NC} %s\n" "$1" >&2
    exit 1
}

# Directories removed on any exit (including error()), so failed runs don't leak files
CLEANUP_DIRS=()
cleanup() {
    for DIR in "${CLEANUP_DIRS[@]+"${CLEANUP_DIRS[@]}"}"; do
        rm -rf "$DIR"
    done
}
trap cleanup EXIT

# Use sudo only when not already root (e.g. minimal Ubuntu containers ship without sudo)
if [ "$(id -u)" = "0" ]; then
    SUDO=""
else
    SUDO="sudo"
fi

INSTALL_URL="https://raw.githubusercontent.com/$REPO/main/scripts/install.sh"
# Records the installed release so `lirah update` can skip a rebuild when nothing changed
VERSION_FILE="${XDG_DATA_HOME:-$HOME/.local/share}/$APP_NAME/installed-version"
# Release channel, stable or dev. Remembered so `lirah update` stays on the chosen one.
CHANNEL_FILE="${XDG_DATA_HOME:-$HOME/.local/share}/$APP_NAME/channel"
CHANNEL="${LIRAH_CHANNEL:-$(cat "$CHANNEL_FILE" 2>/dev/null || echo stable)}"

# Print the block every launcher starts with: `lirah update` re-runs this install script.
# Skipped when ./update is a directory, so `lirah update` can still open a folder named update.
launcher_update_block() {
    cat << EOF
if [ "\${1:-}" = "update" ] && [ ! -d update ]; then
    URL="$INSTALL_URL"
    if command -v curl >/dev/null 2>&1; then
        SCRIPT=\$(curl -fsSL "\$URL")
    else
        SCRIPT=\$(wget -qO- "\$URL")
    fi || { echo "lirah update: failed to download \$URL" >&2; exit 1; }
    LIRAH_UPDATE=1 exec bash -c "\$SCRIPT"
fi
EOF
}

# Print the block that hands `lirah <command>` to the CLI in ~/.lirah/bin. Both are called
# lirah, and when the launcher wins on PATH an agent's `lirah plans ...` would open a new
# window per call instead. A folder of that name still opens in the app.
launcher_cli_block() {
    cat << 'EOF'
case "${1:-}" in
    help|ping|settings|theme|startup|tabs|tab|tasks|task|plans|plan|jobs|job|qa)
        if [ ! -e "$1" ] && [ -x "$HOME/.lirah/bin/lirah" ]; then exec "$HOME/.lirah/bin/lirah" "$@"; fi ;;
esac
EOF
}

# Write ~/.local/bin/lirah: handles `lirah update`, otherwise launches TARGET detached so the terminal can close
write_user_launcher() {
    TARGET="$1"
    LAUNCHER="$HOME/.local/bin/$APP_NAME"
    # Remove first: a leftover symlink from an older install would redirect the write,
    # and a new file keeps a running `lirah update` reading its old copy.
    rm -f "$LAUNCHER"
    {
        echo '#!/bin/bash'
        launcher_update_block
        launcher_cli_block
        echo "nohup \"$TARGET\" \"\$@\" >/dev/null 2>&1 &"
        echo 'disown'
    } > "$LAUNCHER"
    chmod +x "$LAUNCHER"
}

# Write /usr/local/bin/lirah in front of the packaged /usr/bin/lirah to add `lirah update`
write_system_launcher() {
    TARGET="$1"
    LAUNCHER="/usr/local/bin/$APP_NAME"
    TMP=$(mktemp)
    {
        echo '#!/bin/bash'
        echo '# Installed by the Lirah install script to add `lirah update`'
        launcher_update_block
        launcher_cli_block
        echo "exec \"$TARGET\" \"\$@\""
    } > "$TMP"
    # Copy then rename, so a running `lirah update` keeps reading its old copy
    $SUDO mkdir -p /usr/local/bin
    $SUDO cp "$TMP" "$LAUNCHER.new" && $SUDO chmod 755 "$LAUNCHER.new" && $SUDO mv -f "$LAUNCHER.new" "$LAUNCHER" \
        || warn "Could not install $LAUNCHER; 'lirah update' will not be available"
    rm -f "$TMP"
    info "Run '$APP_NAME update' to install the latest release"
}

# Detect architecture
detect_arch() {
    ARCH=$(uname -m)
    case "$ARCH" in
        x86_64|amd64)
            ARCH="x86_64"
            DEB_ARCH="amd64"
            ;;
        aarch64|arm64)
            ARCH="aarch64"
            DEB_ARCH="arm64"
            ;;
        *)
            error "Unsupported architecture: $ARCH"
            ;;
    esac
    info "Detected architecture: $ARCH"
}

# Detect Linux distribution
detect_distro() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        DISTRO_ID="$ID"
        DISTRO_ID_LIKE="${ID_LIKE:-}"
    else
        error "Cannot detect distribution (missing /etc/os-release)"
    fi
    # Treat unlisted Arch derivatives (e.g. Omarchy, CachyOS) as Arch
    case "$DISTRO_ID" in
        arch|manjaro|endeavouros|garuda|artix) ;;
        *)
            case " $DISTRO_ID_LIKE " in
                *" arch "*) DISTRO_ID="arch" ;;
            esac
            ;;
    esac
    info "Detected distribution: $DISTRO_ID"
}

# Fetch a URL to stdout (uses curl or wget)
fetch() {
    if command -v curl >/dev/null 2>&1; then
        curl -fsSL "$1"
    elif command -v wget >/dev/null 2>&1; then
        wget -qO- "$1"
    else
        error "Neither curl nor wget found. Please install one of them."
    fi
}

# Get latest release version from GitHub
get_latest_version() {
    # releases/latest skips prereleases; the release list is newest first and includes them
    LATEST="releases/latest"
    [ "$CHANNEL" = "dev" ] && LATEST="releases?per_page=1"
    VERSION=$(fetch "https://api.github.com/repos/$REPO/$LATEST" | grep '"tag_name"' | head -n 1 | sed -E 's/.*"([^"]+)".*/\1/' || true)
    if [ -z "$VERSION" ]; then
        error "Failed to get latest version from GitHub"
    fi
    # Remove 'v' prefix if present for version number
    VERSION_NUM="${VERSION#v}"
    # A dev tag (vX.Y.Z-dev) names its installers with the plain X.Y.Z
    VERSION_NUM="${VERSION_NUM%%-*}"
    info "Latest version: $VERSION ($CHANNEL channel)"
}

# Download file with progress
download() {
    URL="$1"
    OUTPUT="$2"
    info "Downloading: $URL"
    if command -v wget >/dev/null 2>&1; then
        wget -q --show-progress -O "$OUTPUT" "$URL" || error "Download failed"
    elif command -v curl >/dev/null 2>&1; then
        curl -fSL --progress-bar -o "$OUTPUT" "$URL" || error "Download failed"
    else
        error "Neither curl nor wget found. Please install one of them."
    fi
}

# Verify SHA256 checksum
verify_checksum() {
    FILE="$1"
    EXPECTED="$2"

    if command -v sha256sum >/dev/null 2>&1; then
        ACTUAL=$(sha256sum "$FILE" | cut -d' ' -f1)
    elif command -v shasum >/dev/null 2>&1; then
        ACTUAL=$(shasum -a 256 "$FILE" | cut -d' ' -f1)
    else
        warn "No checksum utility found, skipping verification"
        return 0
    fi

    if [ "$ACTUAL" != "$EXPECTED" ]; then
        error "Checksum verification failed! Expected: $EXPECTED Actual: $ACTUAL"
    fi
    info "Checksum verified successfully"
}

# Get checksum for a specific file from checksums.sha256
get_checksum() {
    FILENAME="$1"
    CHECKSUMS_URL="https://github.com/$REPO/releases/download/$VERSION/checksums.sha256"

    CHECKSUM=$(fetch "$CHECKSUMS_URL" 2>/dev/null | grep -iF "$FILENAME" | grep -v '\.sig' | cut -d' ' -f1 || true)
    if [ -z "$CHECKSUM" ]; then
        warn "Could not fetch checksum for $FILENAME" >&2
        echo ""
    else
        echo "$CHECKSUM"
    fi
}

# Install using DEB package
install_deb() {
    # Release assets use the product name: Lirah_{version}_{arch}.deb
    FILENAME="${DISPLAY_NAME}_${VERSION_NUM}_${DEB_ARCH}.deb"
    URL="https://github.com/$REPO/releases/download/$VERSION/$FILENAME"
    DOWNLOAD_DIR=$(mktemp -d)
    CLEANUP_DIRS+=("$DOWNLOAD_DIR")
    # apt reads local .debs as the _apt user, which can't enter mktemp's 0700 dir
    chmod 755 "$DOWNLOAD_DIR"
    TMPFILE="$DOWNLOAD_DIR/$FILENAME"

    download "$URL" "$TMPFILE"

    CHECKSUM=$(get_checksum "$FILENAME")
    if [ -n "$CHECKSUM" ]; then
        verify_checksum "$TMPFILE" "$CHECKSUM"
    fi

    # Remove old nevo-terminal package if present (project was renamed to lirah)
    if has_pkg "nevo-terminal"; then
        info "Removing old 'nevo-terminal' package (renamed to lirah)..."
        $SUDO apt-get remove -y nevo-terminal
    fi

    info "Installing DEB package..."
    if command -v apt-get >/dev/null 2>&1; then
        # apt-get (stable CLI) resolves the .deb's runtime deps like libwebkit2gtk-4.1-0
        # --allow-downgrades: going from the dev channel back to stable installs an older version
        $SUDO apt-get install -y --allow-downgrades "$TMPFILE" || error "Failed to install DEB package"
    elif command -v dpkg >/dev/null 2>&1; then
        $SUDO dpkg -i "$TMPFILE" || error "Failed to install DEB package"
    else
        error "Neither apt-get nor dpkg found"
    fi

    write_system_launcher "/usr/bin/$APP_NAME"

    info "Installation complete!"
}

# Install using RPM package
install_rpm() {
    # Release assets use the product name: Lirah-{version}-1.{arch}.rpm
    FILENAME="${DISPLAY_NAME}-${VERSION_NUM}-1.${ARCH}.rpm"
    URL="https://github.com/$REPO/releases/download/$VERSION/$FILENAME"
    DOWNLOAD_DIR=$(mktemp -d)
    CLEANUP_DIRS+=("$DOWNLOAD_DIR")
    TMPFILE="$DOWNLOAD_DIR/$FILENAME"

    download "$URL" "$TMPFILE"

    CHECKSUM=$(get_checksum "$FILENAME")
    if [ -n "$CHECKSUM" ]; then
        verify_checksum "$TMPFILE" "$CHECKSUM"
    fi

    info "Installing RPM package..."
    if command -v dnf >/dev/null 2>&1; then
        $SUDO dnf install -y "$TMPFILE" || error "Failed to install RPM package"
    elif command -v zypper >/dev/null 2>&1; then
        $SUDO zypper install -y --allow-unsigned-rpm "$TMPFILE" || error "Failed to install RPM package"
    elif command -v rpm >/dev/null 2>&1; then
        $SUDO rpm -U "$TMPFILE" || error "Failed to install RPM package"
    else
        error "No RPM package manager found (dnf/zypper/rpm)"
    fi

    info "Installation complete!"
}

# Install by building from source (for Arch-based distros where AppImage has EGL issues)
install_from_source() {
    # Toolchain and -dev packages are only needed when compiling
    check_tauri_deps

    remove_stale_builds

    if [ -n "${LIRAH_SOURCE:-}" ]; then
        info "Building from local source in $LIRAH_SOURCE..."
        cd "$LIRAH_SOURCE" || error "Cannot enter $LIRAH_SOURCE"
    else
    # Build on disk, not in /tmp: on tmpfs (e.g. Omarchy) a ~2GB build tree hits the RAM-backed quota.
    BUILD_ROOT="${XDG_CACHE_HOME:-$HOME/.cache}/lirah-build"
    mkdir -p "$BUILD_ROOT"
    BUILD_DIR=$(mktemp -d -p "$BUILD_ROOT")
    CLEANUP_DIRS+=("$BUILD_DIR")
    info "Building from source in $BUILD_DIR..."

    info "Cloning repository (tag: $VERSION)..."
    git clone --depth 1 --branch "$VERSION" "https://github.com/$REPO.git" "$BUILD_DIR/lirah" || error "Failed to clone repository"

    cd "$BUILD_DIR/lirah"
    fi

    info "Installing npm dependencies..."
    npm install || error "Failed to install npm dependencies"

    info "Building Tauri application (this may take a few minutes)..."
    npx tauri build --no-bundle 2>&1 | tail -5 || error "Build failed"

    # Find the built binary
    BINARY="src-tauri/target/release/$APP_NAME"

    if [ ! -f "$BINARY" ]; then
        error "Build succeeded but binary not found at $BINARY"
    fi

    INSTALL_DIR="$HOME/.local/bin"
    mkdir -p "$INSTALL_DIR"

    # Remove first: copying over a running binary fails with "Text file busy"; the running app keeps its copy.
    rm -f "$INSTALL_DIR/${APP_NAME}-bin"
    cp "$BINARY" "$INSTALL_DIR/${APP_NAME}-bin"
    chmod +x "$INSTALL_DIR/${APP_NAME}-bin"

    write_user_launcher "$INSTALL_DIR/${APP_NAME}-bin"

    # Create desktop entry
    DESKTOP_DIR="$HOME/.local/share/applications"
    mkdir -p "$DESKTOP_DIR"

    cat > "$DESKTOP_DIR/${APP_NAME}.desktop" << EOF
[Desktop Entry]
Type=Application
Name=$DISPLAY_NAME
Comment=GUI for Claude Code with integrated terminal and file browser
Exec=$INSTALL_DIR/$APP_NAME
Icon=$APP_NAME
Terminal=false
Categories=Development;Utility;
StartupWMClass=${APP_NAME}-bin
EOF

    # The .deb/.rpm ship the icon themselves; this path has to install it
    ICON_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"
    mkdir -p "$ICON_DIR"
    cp src-tauri/icons/128x128@2x.png "$ICON_DIR/$APP_NAME.png" || warn "Could not install the app icon"

    info "Binary installed to: $INSTALL_DIR/$APP_NAME"
    info "Desktop entry created at: $DESKTOP_DIR/${APP_NAME}.desktop"

    # Check if ~/.local/bin is in PATH
    case ":$PATH:" in
        *":$HOME/.local/bin:"*) ;;
        *)
            warn "~/.local/bin is not in your PATH"
            warn "Add this to your shell config: export PATH=\"\$HOME/.local/bin:\$PATH\""
            ;;
    esac

    info "Installation complete! Run '$APP_NAME' from terminal or launch from your application menu."
}

# Remove build trees leaked into /tmp by older installers, which never cleaned up after a failed build
remove_stale_builds() {
    for DIR in /tmp/tmp.*; do
        [ -d "$DIR/lirah/.git" ] && [ -O "$DIR" ] || continue
        # Only touch dirs holding nothing but our clone
        [ "$(ls -A "$DIR")" = "lirah" ] || continue
        info "Removing leftover build directory $DIR..."
        rm -rf "$DIR"
    done
    rm -rf "${XDG_CACHE_HOME:-$HOME/.cache}/lirah-build"
}

# Install using AppImage (fallback)
install_appimage() {
    # Tauri generates AppImage with format: {ProductName}_{version}_{arch}.AppImage
    FILENAME="${DISPLAY_NAME}_${VERSION_NUM}_${DEB_ARCH}.AppImage"
    URL="https://github.com/$REPO/releases/download/$VERSION/$FILENAME"

    INSTALL_DIR="$HOME/.local/bin"
    APPIMAGE_PATH="$INSTALL_DIR/${APP_NAME}.AppImage"

    mkdir -p "$INSTALL_DIR"

    download "$URL" "$APPIMAGE_PATH"

    CHECKSUM=$(get_checksum "$FILENAME")
    if [ -n "$CHECKSUM" ]; then
        verify_checksum "$APPIMAGE_PATH" "$CHECKSUM"
    fi

    chmod +x "$APPIMAGE_PATH"

    # Create desktop entry
    DESKTOP_DIR="$HOME/.local/share/applications"
    mkdir -p "$DESKTOP_DIR"

    cat > "$DESKTOP_DIR/${APP_NAME}.desktop" << EOF
[Desktop Entry]
Type=Application
Name=$DISPLAY_NAME
Comment=GUI for Claude Code with integrated terminal and file browser
Exec=$APPIMAGE_PATH
Icon=$APP_NAME
Terminal=false
Categories=Development;Utility;
StartupWMClass=$APP_NAME
EOF

    write_user_launcher "$APPIMAGE_PATH"

    ICON_DIR="$HOME/.local/share/icons/hicolor/256x256/apps"
    mkdir -p "$ICON_DIR"
    fetch "https://raw.githubusercontent.com/$REPO/$VERSION/src-tauri/icons/128x128@2x.png" > "$ICON_DIR/$APP_NAME.png" \
        || warn "Could not install the app icon"

    info "AppImage installed to: $APPIMAGE_PATH"
    info "Symlinked as: $INSTALL_DIR/$APP_NAME"
    info "Desktop entry created at: $DESKTOP_DIR/${APP_NAME}.desktop"

    # Check if ~/.local/bin is in PATH
    case ":$PATH:" in
        *":$HOME/.local/bin:"*) ;;
        *)
            warn "~/.local/bin is not in your PATH"
            warn "Add this to your shell config: export PATH=\"\$HOME/.local/bin:\$PATH\""
            ;;
    esac

    info "Installation complete! Run '$APP_NAME' from terminal or launch from your application menu."
}

# Prompt user to install a single dependency
prompt_install() {
    PKG_NAME="$1"
    INSTALL_CMD="$2"
    printf "${YELLOW}[MISSING]${NC} %s is not installed.\n" "$PKG_NAME"
    printf "  Install with: %s\n" "$INSTALL_CMD"
    printf "  Install now? [y/N] "
    read -r REPLY < /dev/tty
    case "$REPLY" in
        [yY]|[yY][eE][sS])
            info "Installing $PKG_NAME..."
            eval "$INSTALL_CMD" || { warn "Failed to install $PKG_NAME"; return 1; }
            info "$PKG_NAME installed successfully"
            ;;
        *)
            warn "Skipping $PKG_NAME"
            return 1
            ;;
    esac
}

# Check if a command exists
has_cmd() {
    command -v "$1" >/dev/null 2>&1
}

# Check if a package is installed (distro-specific)
has_pkg() {
    PKG="$1"
    case "$DISTRO_ID" in
        ubuntu|debian|linuxmint|pop|elementary|zorin|kali)
            dpkg -s "$PKG" >/dev/null 2>&1
            ;;
        arch|manjaro|endeavouros|garuda|artix)
            pacman -Qi "$PKG" >/dev/null 2>&1 || pacman -Qg "$PKG" >/dev/null 2>&1 || return 1
            ;;
        fedora|rhel|centos|rocky|alma|nobara)
            rpm -q "$PKG" >/dev/null 2>&1
            ;;
        opensuse*|suse|sles)
            rpm -q "$PKG" >/dev/null 2>&1
            ;;
        *)
            # Fallback: check ID_LIKE
            case "$DISTRO_ID_LIKE" in
                *debian*|*ubuntu*) dpkg -s "$PKG" >/dev/null 2>&1 ;;
                *fedora*|*rhel*|*suse*) rpm -q "$PKG" >/dev/null 2>&1 ;;
                *) return 1 ;;
            esac
            ;;
    esac
}

# Vite 7 requires Node.js 20.19+ or 22.12+
node_is_supported() {
    has_cmd node || return 1
    NODE_VER=$(node --version | sed 's/^v//')
    NODE_MAJOR=${NODE_VER%%.*}
    NODE_MINOR=$(echo "$NODE_VER" | cut -d. -f2)
    [ "$NODE_MAJOR" -gt 22 ] && return 0
    [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -ge 12 ] && return 0
    [ "$NODE_MAJOR" -eq 21 ] && return 0
    [ "$NODE_MAJOR" -eq 20 ] && [ "$NODE_MINOR" -ge 19 ] && return 0
    return 1
}

# Install nvm and the current Node.js LTS into this shell
install_node_lts() {
    fetch https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash || return 1
    export NVM_DIR="${HOME}/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] || return 1
    # nvm references unset variables, so it can't run under set -u
    set +u
    # shellcheck source=/dev/null
    \. "$NVM_DIR/nvm.sh"
    nvm install --lts
    NVM_STATUS=$?
    set -u
    return $NVM_STATUS
}

# Check and prompt for Tauri build dependencies
check_tauri_deps() {
    info "Checking Tauri build dependencies..."
    MISSING=0

    # Common tools (check via command)
    for CMD in curl wget file git; do
        if ! has_cmd "$CMD"; then
            case "$DISTRO_ID" in
                ubuntu|debian|linuxmint|pop|elementary|zorin|kali)
                    prompt_install "$CMD" "$SUDO apt-get install -y $CMD" || MISSING=$((MISSING + 1))
                    ;;
                arch|manjaro|endeavouros|garuda|artix)
                    prompt_install "$CMD" "$SUDO pacman -S --needed --noconfirm $CMD" || MISSING=$((MISSING + 1))
                    ;;
                fedora|rhel|centos|rocky|alma|nobara)
                    prompt_install "$CMD" "$SUDO dnf install -y $CMD" || MISSING=$((MISSING + 1))
                    ;;
                *)
                    warn "$CMD is missing — please install it manually"
                    MISSING=$((MISSING + 1))
                    ;;
            esac
        fi
    done

    # Distro-specific library packages
    case "$DISTRO_ID" in
        ubuntu|debian|linuxmint|pop|elementary|zorin|kali)
            DEB_DEPS="libwebkit2gtk-4.1-dev build-essential libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libgtk-3-dev"
            for PKG in $DEB_DEPS; do
                if ! has_pkg "$PKG"; then
                    prompt_install "$PKG" "$SUDO apt-get install -y $PKG" || MISSING=$((MISSING + 1))
                fi
            done
            ;;
        arch|manjaro|endeavouros|garuda|artix)
            ARCH_DEPS="webkit2gtk-4.1 base-devel openssl gtk3 appmenu-gtk-module libappindicator-gtk3 librsvg xdotool"
            for PKG in $ARCH_DEPS; do
                if ! has_pkg "$PKG"; then
                    prompt_install "$PKG" "$SUDO pacman -S --needed --noconfirm $PKG" || MISSING=$((MISSING + 1))
                fi
            done
            ;;
        fedora|rhel|centos|rocky|alma|nobara)
            FED_DEPS="webkit2gtk4.1-devel openssl-devel gtk3-devel libappindicator-gtk3-devel librsvg2-devel libxdo-devel"
            for PKG in $FED_DEPS; do
                if ! has_pkg "$PKG"; then
                    prompt_install "$PKG" "$SUDO dnf install -y $PKG" || MISSING=$((MISSING + 1))
                fi
            done
            # C development group
            if ! dnf group info "C Development Tools and Libraries" 2>/dev/null | grep -q "Installed"; then
                prompt_install "C Development Tools" "$SUDO dnf group install -y 'C Development Tools and Libraries'" || MISSING=$((MISSING + 1))
            fi
            ;;
        opensuse*|suse|sles)
            SUSE_DEPS="webkit2gtk3-devel libopenssl-devel gtk3-devel libappindicator3-devel librsvg-devel libxdo-devel"
            for PKG in $SUSE_DEPS; do
                if ! has_pkg "$PKG"; then
                    prompt_install "$PKG" "$SUDO zypper install -y $PKG" || MISSING=$((MISSING + 1))
                fi
            done
            ;;
        *)
            case "$DISTRO_ID_LIKE" in
                *debian*|*ubuntu*)
                    DEB_DEPS="libwebkit2gtk-4.1-dev build-essential libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libgtk-3-dev"
                    for PKG in $DEB_DEPS; do
                        if ! has_pkg "$PKG"; then
                            prompt_install "$PKG" "$SUDO apt-get install -y $PKG" || MISSING=$((MISSING + 1))
                        fi
                    done
                    ;;
                *fedora*|*rhel*)
                    FED_DEPS="webkit2gtk4.1-devel openssl-devel gtk3-devel libappindicator-gtk3-devel librsvg2-devel libxdo-devel"
                    for PKG in $FED_DEPS; do
                        if ! has_pkg "$PKG"; then
                            prompt_install "$PKG" "$SUDO dnf install -y $PKG" || MISSING=$((MISSING + 1))
                        fi
                    done
                    ;;
                *)
                    warn "Unknown distro — cannot check Tauri dependencies automatically"
                    warn "See https://v2.tauri.app/start/prerequisites/ for required packages"
                    ;;
            esac
            ;;
    esac

    # Check Rust toolchain
    if ! has_cmd rustc; then
        printf "${YELLOW}[MISSING]${NC} Rust toolchain is not installed.\n"
        printf "  Install with: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh\n"
        printf "  Install now? [y/N] "
        read -r REPLY < /dev/tty
        case "$REPLY" in
            [yY]|[yY][eE][sS])
                if fetch https://sh.rustup.rs | sh -s -- -y && [ -f "$HOME/.cargo/env" ]; then
                    . "$HOME/.cargo/env"
                    info "Rust installed successfully"
                else
                    warn "Failed to install Rust"
                    MISSING=$((MISSING + 1))
                fi
                ;;
            *)
                warn "Skipping Rust — required for building Tauri apps"
                MISSING=$((MISSING + 1))
                ;;
        esac
    else
        info "Rust $(rustc --version | cut -d' ' -f2) found"
    fi

    # Check Node.js
    if ! has_cmd node; then
        printf "${YELLOW}[MISSING]${NC} Node.js is not installed.\n"
        printf "  Recommended: install via nvm (https://github.com/nvm-sh/nvm)\n"
        printf "  Install nvm + Node.js now? [y/N] "
        read -r REPLY < /dev/tty
        case "$REPLY" in
            [yY]|[yY][eE][sS])
                fetch https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash || { warn "Failed to install nvm"; MISSING=$((MISSING + 1)); }
                install_node_lts
                if has_cmd node; then
                    info "Node.js $(node --version) installed successfully"
                else
                    warn "Failed to install Node.js"
                    MISSING=$((MISSING + 1))
                fi
                ;;
            *)
                warn "Skipping Node.js — required for building the frontend"
                MISSING=$((MISSING + 1))
                ;;
        esac
    elif ! node_is_supported; then
        # Ubuntu's apt nodejs (12/18) is too old for Vite 7
        printf "${YELLOW}[OUTDATED]${NC} Node.js $(node --version) is too old (need >= 20.19).\n"
        printf "  Install the current LTS via nvm now? [y/N] "
        read -r REPLY < /dev/tty
        case "$REPLY" in
            [yY]|[yY][eE][sS])
                install_node_lts
                if node_is_supported; then
                    info "Node.js $(node --version) installed successfully"
                else
                    warn "Failed to install a supported Node.js"
                    MISSING=$((MISSING + 1))
                fi
                ;;
            *)
                warn "Skipping Node.js upgrade — the frontend build will likely fail"
                MISSING=$((MISSING + 1))
                ;;
        esac
    else
        info "Node.js $(node --version) found"
    fi

    if [ "$MISSING" -gt 0 ]; then
        warn "$MISSING dependency/dependencies were skipped or failed to install"
        printf "  Continue with installation anyway? [y/N] "
        read -r REPLY < /dev/tty
        case "$REPLY" in
            [yY]|[yY][eE][sS]) ;;
            *) error "Aborting installation due to missing dependencies" ;;
        esac
    else
        info "All Tauri dependencies are satisfied!"
    fi
}

# Main installation logic
main() {
    info "Installing $DISPLAY_NAME..."

    # Check for root (we need sudo for package installation)
    if [ "$(id -u)" = "0" ]; then
        warn "Running as root. Consider running as a normal user (sudo will be used when needed)."
    elif ! has_cmd sudo; then
        error "sudo is required to install packages. Install it or run as root."
    fi

    detect_arch
    detect_distro

    # A local build has no release version, so `lirah update` will still install the next release.
    if [ -n "${LIRAH_SOURCE:-}" ]; then
        install_from_source
        return
    fi

    get_latest_version

    if [ "${LIRAH_UPDATE:-}" = "1" ] && [ -f "$VERSION_FILE" ] && [ "$(cat "$VERSION_FILE")" = "$VERSION" ]; then
        info "$DISPLAY_NAME $VERSION is already installed, nothing to update."
        return
    fi

    install_app

    mkdir -p "$(dirname "$VERSION_FILE")"
    echo "$VERSION" > "$VERSION_FILE"
    echo "$CHANNEL" > "$CHANNEL_FILE"
}

# Pick the install method for this distro and architecture
install_app() {
    # Releases only ship x86_64 Linux packages; other architectures must compile
    if [ "$ARCH" != "x86_64" ]; then
        info "No prebuilt $ARCH Linux package, building from source..."
        install_from_source
        return
    fi

    # Determine installation method based on distro
    case "$DISTRO_ID" in
        ubuntu|debian|linuxmint|pop|elementary|zorin|kali)
            install_deb
            ;;
        fedora|rhel|centos|rocky|alma|nobara)
            install_rpm
            ;;
        opensuse*|suse|sles)
            install_rpm
            ;;
        arch|manjaro|endeavouros|garuda|artix)
            # Arch-based distros: build from source to avoid AppImage EGL incompatibility
            info "Arch-based distro detected, building from source..."
            install_from_source
            ;;
        *)
            # Check ID_LIKE for derivatives
            case "$DISTRO_ID_LIKE" in
                *debian*|*ubuntu*)
                    install_deb
                    ;;
                *fedora*|*rhel*)
                    install_rpm
                    ;;
                *suse*)
                    install_rpm
                    ;;
                *)
                    warn "Unknown distribution: $DISTRO_ID"
                    info "Falling back to AppImage installation..."
                    install_appimage
                    ;;
            esac
            ;;
    esac
}

main "$@"
