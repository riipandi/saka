use std::fmt::Write;

use serde_json::Value;

use crate::Error;

/// The app's static document around every page: the `<html lang>`, the head markup every page
/// shares (charset, viewport, icons, theme colour, critical CSS), and the markup inside the root
/// element until the SPA mounts (a loader). All three are trusted markup written as is.
#[derive(Clone, Debug)]
pub struct Shell {
    lang: &'static str,
    head: &'static str,
    body: &'static str,
    root_id: &'static str,
    fonts: &'static [&'static str],
}

impl Shell {
    /// A shell for `lang` with an empty head and an empty `#root`.
    pub fn new(lang: &'static str) -> Self {
        Self {
            lang,
            head: "",
            body: "",
            root_id: "root",
            fonts: &[],
        }
    }

    /// Head markup every page shares, written before the page's own head.
    #[must_use]
    pub fn head(mut self, html: &'static str) -> Self {
        self.head = html;
        self
    }

    /// Markup inside the root element until the SPA replaces it.
    #[must_use]
    pub fn body(mut self, html: &'static str) -> Self {
        self.body = html;
        self
    }

    /// The id of the element the SPA mounts on (default `root`).
    #[must_use]
    pub fn root_id(mut self, id: &'static str) -> Self {
        self.root_id = id;
        self
    }

    /// Fonts to preload in the document head, before the stylesheets, so the browser fetches them
    /// with the page and not after the CSS parses.
    ///
    /// Each source is the tail of a build manifest key (the font's path in `node_modules`, for
    /// example `allo-font/fonts/webfonts/AlloVariable.woff2`), matched on a path boundary. A source
    /// no manifest key ends with makes [`Vixum::embedded`](crate::Vixum::embedded) fail, so a
    /// renamed font is caught at startup. [`Vixum::dev`](crate::Vixum::dev) emits no font preload:
    /// Vite serves the font where the stylesheet names it, so the file has no stable URL to link.
    ///
    /// Since v0.5.0.
    #[must_use]
    pub fn preload_fonts(mut self, sources: &'static [&'static str]) -> Self {
        self.fonts = sources;
        self
    }

    /// The preload links for [`Shell::preload_fonts`], resolved against the build manifest.
    pub(crate) fn font_tags(&self, manifest: &str) -> Result<String, Error> {
        if self.fonts.is_empty() {
            return Ok(String::new());
        }
        let manifest: Value =
            serde_json::from_str(manifest).map_err(|err| Error(format!("the build manifest does not parse: {err}")))?;
        let chunks = manifest
            .as_object()
            .ok_or_else(|| Error("the build manifest is not an object".into()))?;
        let mut tags = String::new();
        for source in self.fonts {
            let file = chunks
                .iter()
                .find(|(key, _)| {
                    key.strip_suffix(source)
                        .is_some_and(|rest| rest.is_empty() || rest.ends_with('/'))
                })
                .and_then(|(_, chunk)| chunk["file"].as_str())
                .ok_or_else(|| Error(format!("no font in the build manifest ends with `{source}`")))?;
            let _ = write!(
                tags,
                "<link rel=\"preload\" as=\"font\" type=\"font/woff2\" crossorigin href=\"/{file}\">"
            );
        }
        Ok(tags)
    }

    /// The whole document: `page_head` (the page's own head) and `tags` (the entry's scripts and
    /// styles) go in the head after the shared markup.
    pub(crate) fn render(&self, page_head: &str, tags: &str) -> String {
        let mut out = String::with_capacity(self.head.len() + self.body.len() + page_head.len() + tags.len() + 128);
        let _ = write!(
            out,
            "<!doctype html><html lang=\"{}\"><head>{}{page_head}{tags}</head><body><div id=\"{}\">{}</div></body></html>",
            self.lang, self.head, self.root_id, self.body
        );
        out
    }
}

/// The script, stylesheet, and modulepreload tags for the build manifest's entry chunk
/// (`build.manifest` in Vite, `.vite/manifest.json`), served from the site root.
pub(crate) fn entry_tags(manifest: &str) -> Result<String, Error> {
    let manifest: Value =
        serde_json::from_str(manifest).map_err(|err| Error(format!("the build manifest does not parse: {err}")))?;
    let chunks = manifest
        .as_object()
        .ok_or_else(|| Error("the build manifest is not an object".into()))?;
    let (entry_key, entry) = chunks
        .iter()
        .find(|(_, chunk)| chunk["isEntry"].as_bool() == Some(true))
        .ok_or_else(|| Error("the build manifest has no entry chunk".into()))?;

    // Depth-first over static imports, once each, so every stylesheet and preload is listed once.
    let mut seen = vec![entry_key.as_str()];
    let mut stack = vec![entry];
    let (mut styles, mut preloads) = (Vec::new(), Vec::new());
    while let Some(chunk) = stack.pop() {
        for css in chunk["css"].as_array().into_iter().flatten().filter_map(Value::as_str) {
            if !styles.contains(&css) {
                styles.push(css);
            }
        }
        for key in chunk["imports"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
        {
            if !seen.contains(&key)
                && let Some(import) = chunks.get(key)
            {
                seen.push(key);
                if let Some(file) = import["file"].as_str() {
                    preloads.push(file);
                }
                stack.push(import);
            }
        }
    }

    let file = entry["file"]
        .as_str()
        .ok_or_else(|| Error("the entry chunk has no file".into()))?;
    let mut tags = String::new();
    for css in styles {
        let _ = write!(tags, "<link rel=\"stylesheet\" crossorigin href=\"/{css}\">");
    }
    for file in preloads {
        let _ = write!(tags, "<link rel=\"modulepreload\" crossorigin href=\"/{file}\">");
    }
    let _ = write!(tags, "<script type=\"module\" crossorigin src=\"/{file}\"></script>");
    Ok(tags)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn entry_tags_follow_static_imports_once() {
        let manifest = r#"{
            "app/main.tsx": {"file": "assets/main-a1.js", "isEntry": true, "css": ["assets/main-b2.css"], "imports": ["_vendor", "_shared"]},
            "_vendor": {"file": "assets/vendor-c3.js", "imports": ["_shared"]},
            "_shared": {"file": "assets/shared-d4.js", "css": ["assets/shared-e5.css"]},
            "app/routes/login.tsx": {"file": "assets/login-f6.js", "isDynamicEntry": true}
        }"#;
        let tags = entry_tags(manifest).unwrap();
        assert_eq!(
            tags,
            concat!(
                r#"<link rel="stylesheet" crossorigin href="/assets/main-b2.css">"#,
                r#"<link rel="stylesheet" crossorigin href="/assets/shared-e5.css">"#,
                r#"<link rel="modulepreload" crossorigin href="/assets/vendor-c3.js">"#,
                r#"<link rel="modulepreload" crossorigin href="/assets/shared-d4.js">"#,
                r#"<script type="module" crossorigin src="/assets/main-a1.js"></script>"#,
            )
        );
    }

    #[test]
    fn fonts_resolve_against_manifest_keys_on_a_path_boundary() {
        let manifest = r#"{
            "app/main.tsx": {"file": "assets/main-a1.js", "isEntry": true},
            "../../node_modules/.pnpm/allo-font@1.2.2/node_modules/allo-font/fonts/webfonts/AlloVariable.woff2": {"file": "assets/AlloVariable-b2.woff2"}
        }"#;
        let shell = Shell::new("en").preload_fonts(&["allo-font/fonts/webfonts/AlloVariable.woff2"]);
        assert_eq!(
            shell.font_tags(manifest).unwrap(),
            r#"<link rel="preload" as="font" type="font/woff2" crossorigin href="/assets/AlloVariable-b2.woff2">"#
        );
        assert_eq!(Shell::new("en").font_tags(manifest).unwrap(), "");
        // `lloVariable.woff2` is a suffix of the key but not a path segment.
        assert!(
            Shell::new("en")
                .preload_fonts(&["lloVariable.woff2"])
                .font_tags(manifest)
                .is_err()
        );
        assert!(
            Shell::new("en")
                .preload_fonts(&["missing.woff2"])
                .font_tags(manifest)
                .is_err()
        );
    }

    #[test]
    fn a_manifest_without_an_entry_is_refused() {
        assert!(entry_tags("{}").is_err());
        assert!(entry_tags("[]").is_err());
    }

    #[test]
    fn the_shell_wraps_head_and_root() {
        let html = Shell::new("en")
            .head("<meta charset=\"utf-8\">")
            .body("<p>Loading</p>")
            .render("<title>Langdon</title>", "<script></script>");
        assert_eq!(
            html,
            "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Langdon</title><script></script></head><body><div id=\"root\"><p>Loading</p></div></body></html>"
        );
    }
}
