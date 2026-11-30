/* Copyright 2026 Andrew Riachi
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
use crate::{MatchingContext, Optimizations};
use crate::result::{Error, ErrorKind, IntoResultExt, Result};
use log::warn;
use scraper::Html;
use std::collections::HashSet;
use std::ffi::OsStr;
use std::fs::{self, DirEntry};
use std::io;
use std::path::{Path, PathBuf};
use serde::Serialize;
use style::context::QuirksMode;
use style::media_queries::MediaList;
use style::servo_arc::Arc;
use style::shared_lock::SharedRwLock;
use style::stylesheets::{
    AllowImportRules, DocumentStyleSheet, Origin, Stylesheet, UrlExtraData
};

pub fn websites_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("websites")
}

pub struct ParsedWebsite {
    pub name: String,
    document: Html,
    stylesheets: Vec<DocumentStyleSheet>,
    stylesheet_lock: SharedRwLock
}

impl ParsedWebsite {
    pub fn new(
        name: String,
        document: Html,
        stylesheets: Vec<DocumentStyleSheet>,
        stylesheet_lock: SharedRwLock
    ) -> Self {
        Self {
            name,
            document,
            stylesheets,
            stylesheet_lock,
        }
    }

    pub fn document(&self) -> &Html {
        &self.document
    }

    pub fn fresh_document(&self) -> Html {
        self.document.clone()
    }

    pub fn stylesheet_lock(&self) -> &SharedRwLock {
        &self.stylesheet_lock
    }

    pub fn stylesheets(&self) -> &[DocumentStyleSheet] {
        &self.stylesheets
    }

    pub fn get_matcher(&self, optimizations: Optimizations) -> MatchingContext {
        MatchingContext::new(
            self.stylesheets.iter(),
            self.stylesheet_lock.clone(),
            optimizations,
        )
    }
}

pub fn get_all_documents_and_selectors(websites_path: &Path) -> Result<impl Iterator<Item = Result<ParsedWebsite>> + use<>> {
    let websites = get_websites_dirs(websites_path, "")?;
    Ok(
        websites.into_iter().filter_map(|r|
            r.and_then(|path|
                get_document_and_selectors(&path)
            ).transpose()
        )
    )
}

pub fn get_document_and_selectors(
    website_path: &Path
) -> Result<Option<ParsedWebsite>> {
    if !website_path.is_dir() {
        warn!("ignoring {} because it is not a directory", website_path.display());
        return Ok(None);
    }
    let document = match parse_website(website_path) {
        Ok(Some(html)) => html,
        Ok(None) =>  {
            warn!("ignoring {}, no html file found", website_path.display());
            return Ok(None);
        },
        Err(e) => return Err(e),
    };
    let stylesheet_lock = SharedRwLock::new();
    let style_tag_selector = scraper::Selector::parse("style").unwrap();
    let style_tags = document.select(&style_tag_selector);
    let stylesheets_from_style_tags = style_tags.filter_map(|elt| {
        let css = elt.text().collect::<String>();
        match parse_stylesheet(
            &css,
            UrlExtraData::from(url::Url::parse("about:blank").unwrap()),
            &stylesheet_lock,
        ) {
            Ok(v) => Some(v),
            Err(e) => {
                warn!("error parsing a style tag from website {}: {}. Skipping.", website_path.display(), e);
                None
            }
        }
    });
    let stylesheet_paths: Vec<CssFile> = get_stylesheet_paths(&document);
    let stylesheets_from_files = stylesheet_paths.into_iter()
        .filter_map(|f| {
            match parse_css_file(&website_path, &f, &stylesheet_lock) {
                Ok(v) => Some(v),
                Err(e) => {
                    warn!("error parsing CSS file {}: {}. Skipping.", f.0.display(), e);
                    None
                },
            }
        });
    let stylesheets = stylesheets_from_style_tags.chain(stylesheets_from_files).collect();
    let website_name = website_path
        .file_name()
        .and_then(OsStr::to_str)
        .unwrap()
        .to_owned();
    Ok(Some(ParsedWebsite::new(
        website_name,
        document,
        stylesheets,
        stylesheet_lock,
    )))
}

pub fn get_websites_dirs(websites_path: &Path, filter: &str) -> Result<Vec<Result<PathBuf>>> {
    let websites_dir = fs::read_dir(&websites_path).into_result(Some(websites_path.to_path_buf()))?;
    if filter.is_empty() {
        let websites_path = websites_path.to_path_buf();
        Ok(
            websites_dir.map(move |website| { // move websites_path
                website.map(|d| d.path()).into_result(Some(websites_path.clone()))
            }).collect()
        )
    } else {
        let mut names = HashSet::new();
        let mut result = Vec::new();
        for name in filter.split(',').map(str::trim) {
            let website = websites_path.join(name);
            if !names.insert(name) {
                continue;
            }
            if !website.is_dir() {
                result.push(Err(Error::other(format!("Filter {name:?} did not resolve to a website directory at {}", website.display()))));
            } else {
                result.push(Ok(website))
            }
        }
        Ok(result)
    }
}

fn parse_website(website: &Path)-> Result<Option<Html>> {
    let main = get_main_html(website)?;
    main.map(parse_main_html).transpose()
}

#[derive(Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Hash)]
pub struct HtmlFile(pub PathBuf);

#[derive(Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Hash)]
pub struct CssFile(pub PathBuf);

fn get_main_html(website: &Path) -> Result<Option<HtmlFile>> {
    let website_path = Some(website.to_path_buf());
    let files = fs::read_dir(website).into_result(website_path.clone())?;
    let f = |entry: DirEntry| {
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("html") {
            Some(HtmlFile(PathBuf::from(path)))
        } else {
            None
        }
    };
    let mut found: Vec<HtmlFile> = files.collect::<io::Result<Vec<_>>>().into_result(website_path)?.into_iter().filter_map(f).collect();
    match found.len() {
        0 => Ok(None),
        1 => Ok(Some(found.pop().unwrap())),
        _ => Err(Error{ path: Some(website.to_path_buf()), error: ErrorKind::MultipleHtmlFiles(found) })  
    }
}

fn parse_main_html(HtmlFile(website): HtmlFile) -> Result<Html> {
    let contents = fs::read_to_string(&website).into_result(Some(website))?;
    Ok(Html::parse_document(&contents))
}

/// Returns the relative paths of stylesheets referenced by the given document.
fn get_stylesheet_paths(document: &Html) -> Vec<CssFile> {
    let selector = scraper::Selector::parse(r#"link[rel="stylesheet"]"#).unwrap();
    document.select(&selector).filter_map(|elt| {
        let Some(path) = elt.attr("href") else {
            warn!("Found no href attribute in link element: {}. Skipping.", elt.html());
            return None;
        };
        Some(CssFile(PathBuf::from(path)))
    }).collect()
}

// TODO: returning iterator from these would probably be ideal.
fn parse_css_file(
    base: &Path,
    CssFile(stylesheet_path): &CssFile,
    shared_lock: &SharedRwLock,
) -> Result<DocumentStyleSheet> {
    let full_path = base.join(stylesheet_path);
    let css = fs::read_to_string(&full_path).into_result(Some(full_path))?;
    let url = url::Url::from_file_path(base.join(stylesheet_path))
        .unwrap_or_else(|_| url::Url::parse("about:blank").unwrap());
    parse_stylesheet(&css, UrlExtraData::from(url), shared_lock)
}

pub(crate) fn parse_stylesheet(
    css: &str,
    url_data: UrlExtraData,
    shared_lock: &SharedRwLock,
) -> Result<DocumentStyleSheet> {
    let media = Arc::new(shared_lock.wrap(MediaList::empty()));
    Ok(DocumentStyleSheet(Arc::new(Stylesheet::from_str(
        css,
        url_data,
        Origin::Author,
        media,
        shared_lock.clone(),
        None,
        None,
        QuirksMode::NoQuirks,
        AllowImportRules::No,
    ))))
}

#[cfg(test)]
mod tests {
    use std::fmt::Write as _;
    use std::{fs, path::PathBuf};
    use crate::Selector;
    use crate::result::IntoResultExt;
    use crate::parse::{CssFile, get_document_and_selectors, get_main_html, get_stylesheet_paths, parse_css_file, parse_main_html};
    use cssparser::ToCss as _;
    use style::shared_lock::SharedRwLock;
    use test_log::test;

    /// In all of these tests:
    ///   - Err() represents an unexpected error occurring during the test
    ///   - panic represents a test failure


    #[test]
    fn ensures_main_html_exists() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        let is_err = get_main_html(website_path).is_ok_and(|h| h.is_none());
        assert!(is_err);
        Ok(())
    }

    #[test]
    fn ensures_not_multiple_main_html() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        for i in 1..=2 {
            let html_path = website_path.join(format!("{i}.html"));
            fs::File::create_new(&html_path).into_result(Some(html_path))?;
        }
        let is_err = get_main_html(website_path).is_err_and(|e| e.is_html_and(|_| true));
        assert!(is_err);
        Ok(())
    }

    #[test]
    fn ensures_main_html_is_file() -> std::io::Result<()> {
        let website_dir = tempfile::tempdir()?;
        let website_path = website_dir.path();
        fs::create_dir(website_path.join("index.html"))?;
        let main_res = get_main_html(website_path);
        let is_err = matches!(main_res, Ok(None));
        assert!(is_err);
        Ok(())
    }

    #[test]
    fn parses_main_html() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        fs::write(website_path.join("index.html"), "<html><body><h1>Hello, World!</h1></body></html>").into_result(Some(website_path.to_path_buf()))?;
        println!("{:?}", website_path);
        let main_html = get_main_html(website_path)?.unwrap();
        parse_main_html(main_html).unwrap();
        Ok(())
    }

    #[test]
    fn gets_stylesheet_paths() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        fs::write(website_path.join("index.html"), r#"<html><head><link rel="stylesheet" href="style1.css"><link rel="stylesheet" href="style2.css"></head><body><h1>Hello, World!</h1></body></html>"#)
            .into_result(Some(website_path.to_path_buf()))?;
        let main_html = get_main_html(website_path)?.unwrap();
        let document = parse_main_html(main_html)?;
        let mut stylesheets = get_stylesheet_paths(&document);
        let mut expected: Vec<_> = vec!["style1.css", "style2.css"]
            .into_iter()
            .map(|s| CssFile(PathBuf::from(s)))
            .collect();
        stylesheets.sort();
        expected.sort();
        assert_eq!(stylesheets, expected);
        Ok(())
    }

    #[test]
    fn excludes_non_stylesheet_paths() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        let index_html_path = website_path.join("index.html");
        fs::write(&index_html_path, r#"<html><head><link rel="stylesheet" href="style1.css"><link rel="stylesheet" href="style2.css"><link rel="prerender" href="boogeyman"></head><body><h1>Hello, World!</h1></body></html>"#).into_result(Some(index_html_path))?;
        let main_html = get_main_html(website_path)?.unwrap();
        let document = parse_main_html(main_html)?;
        let mut stylesheets = get_stylesheet_paths(&document);
        let mut expected: Vec<_> = vec!["style1.css", "style2.css"]
            .into_iter()
            .map(|s| CssFile(PathBuf::from(s)))
            .collect();
        stylesheets.sort();
        expected.sort();
        assert_eq!(stylesheets, expected);
        Ok(())
    }

    #[test]
    fn parses_github_rust_scraper_css() -> super::Result<()> {
        let base = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let css_path = CssFile(PathBuf::from("src/test_github_rust_scraper.css"));
        let lock = SharedRwLock::new();
        let stylesheet = parse_css_file(&base, &css_path, &lock)?;
        let context = crate::MatchingContext::new(
            std::iter::once(&stylesheet),
            lock,
            crate::Optimizations::from_none(),
        );
        let selectors = context.get_selectors();
        let mut res = String::new();
        for selector in selectors {
            writeln!(&mut res, "{}", selector.to_css_string()).unwrap();
        }
        insta::assert_snapshot!(res);
        Ok(())
    }

    #[test]
    fn preserves_child_combinators_in_inline_style_tags() -> super::Result<()> {
        let website_dir = tempfile::tempdir().into_result(None)?;
        let website_path = website_dir.path();
        let index_html_path = website_path.join("index.html");
        fs::write(
            &index_html_path,
            r#"<html><head><style>:is(.foo > :not(.bar)) { color: red; }</style></head><body></body></html>"#,
        ).into_result(Some(index_html_path))?;

        let website = get_document_and_selectors(website_path)?
            .expect("expected parsed website");
        let selectors: Vec<_> = website
            .get_matcher(crate::Optimizations::from_none())
            .get_selectors()
            .iter()
            .map(Selector::to_css_string)
            .collect();

        assert!(selectors.iter().any(|selector| selector.contains(">")));
        assert!(selectors.iter().all(|selector| !selector.contains("&gt;")));
        Ok(())
    }
}
