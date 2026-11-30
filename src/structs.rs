/* Copyright 2026 Andrew Riachi
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
use serde::Serialize;
use std::hash::DefaultHasher;
use std::hash::Hash;
use std::hash::Hasher as _;

use crate::element_to_string;

pub fn element_id(value: scraper::ElementRef<'_>) -> u64 {
    let mut hasher = DefaultHasher::new();
    value.id().hash(&mut hasher);
    hasher.finish()
}

#[derive(Debug, Clone, Eq, Ord, Serialize)]
pub struct Element {
    pub id: u64,
    pub html: String,
}

pub type Selector = selectors::parser::Selector<style::selector_parser::SelectorImpl>;

impl From<scraper::ElementRef<'_>> for Element {
    fn from(value: scraper::ElementRef) -> Self {
        Self{
            id: element_id(value),
            html: element_to_string(value),
        }
    }
}

impl PartialOrd for Element {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        self.id.partial_cmp(&other.id)
    }
}

impl PartialEq for Element {
    fn eq(&self, other: &Self) -> bool {
        self.id == other.id
    }
}

impl Hash for Element {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        self.id.hash(state);
    }
}

/// Borrowed forms of result structs
pub mod borrowed {
    use super::Selector;
    use scraper::ElementRef;
    use smallvec::SmallVec;

    #[derive(Debug, Clone)]
    pub struct DocumentMatches<'a>(pub Vec<ElementMatches<'a>>);

    #[derive(Debug, Clone)]
    pub struct ElementMatches<'a> {
        pub element: ElementRef<'a>,
        pub selectors: SelectorsOrSharedStyles<'a>, 
    }

    /// When we try to share styles, we circumvent selector matching entirely. The
    /// algorithm does not give us the selectors that matched, but rather, the
    /// element which this one is similar to. This enum can report this information,
    /// so we can trace back to the element we are sharing styles with and therefore
    /// the selectors that would have matched.
    #[derive(Clone, Debug)]
    pub enum SelectorsOrSharedStyles<'a> {
        Selectors(SmallVec<[&'a Selector; 16]>),
        SharedWithElement(u64),
    }
}

/// Owned forms of result structs
pub mod owned {
    use super::{Element, Selector};
    use super::borrowed::{DocumentMatches, ElementMatches, SelectorsOrSharedStyles};
    use smallvec::SmallVec;

    #[derive(Debug, Clone)]
    pub struct OwnedDocumentMatches(pub Vec<OwnedElementMatches>);

    impl From<&DocumentMatches<'_>> for OwnedDocumentMatches {
        fn from(value: &DocumentMatches<'_>) -> Self {
            Self(value.0.iter().map(OwnedElementMatches::from).collect())
        }
    }

    #[derive(Debug, Clone)]
    pub struct OwnedElementMatches {
        pub element: Element,
        pub selectors: OwnedSelectorsOrSharedStyles,
    }

    impl From<&ElementMatches<'_>> for OwnedElementMatches {
        fn from(value: &ElementMatches<'_>) -> Self {
            Self {
                element: value.element.into(),
                selectors: (&value.selectors).into(),
            }
        }
    }

    #[derive(Clone, Debug)]
    pub enum OwnedSelectorsOrSharedStyles {
        Selectors(SmallVec<[Selector; 16]>),
        SharedWithElement(u64),
    }

    impl From<&SelectorsOrSharedStyles<'_>> for OwnedSelectorsOrSharedStyles {
        fn from(value: &SelectorsOrSharedStyles<'_>) -> Self {
            match value {
                SelectorsOrSharedStyles::Selectors(selectors) => {
                    let selectors = selectors.iter().map(std::ops::Deref::deref).cloned().collect();
                    Self::Selectors(selectors)
                }
                SelectorsOrSharedStyles::SharedWithElement(id) => Self::SharedWithElement(*id),
            }
        }
    }
}

pub mod set {
    use std::collections::{HashMap, HashSet};

    use ::cssparser::ToCss as _;
    use selectors::parser::Selector;
    use serde::Serialize;

    use super::Element;
    use super::owned::{OwnedDocumentMatches, OwnedElementMatches, OwnedSelectorsOrSharedStyles};

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub struct SetDocumentMatches(pub HashMap<u64, SetElementMatches>);

    impl From<OwnedDocumentMatches> for SetDocumentMatches {
        fn from(OwnedDocumentMatches(v): OwnedDocumentMatches) -> Self {
            let num_elements = v.len();
            let map: HashMap<_, _> = v.into_iter().map(|oem| {
                (oem.element.id, oem.into())
            }).collect();
            debug_assert_eq!(map.len(), num_elements);
            SetDocumentMatches(map)
        }
    }

    impl SetDocumentMatches {
        pub fn find_selectors(&self, id: u64) -> &HashSet<String> {
            match &self.0.get(&id).unwrap().selectors {
                SetSelectorsOrSharedStyles::Selectors(hash_set) => hash_set,
                SetSelectorsOrSharedStyles::SharedWithElement(id) => self.find_selectors(*id),
            }
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub struct SetElementMatches {
        pub element: Element,
        pub selectors: SetSelectorsOrSharedStyles,
    }

    impl From<OwnedElementMatches> for SetElementMatches {
        fn from(value: OwnedElementMatches) -> Self {
            SetElementMatches {
                element: value.element,
                selectors: value.selectors.into(),
            }
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub enum SetSelectorsOrSharedStyles {
        Selectors(HashSet<String>),
        SharedWithElement(u64),
    }

    impl From<OwnedSelectorsOrSharedStyles> for SetSelectorsOrSharedStyles {
        fn from(value: OwnedSelectorsOrSharedStyles) -> Self {
            match value {
                OwnedSelectorsOrSharedStyles::Selectors(selectors) => {
                    let selectors = selectors.iter().map(Selector::to_css_string).collect();
                    SetSelectorsOrSharedStyles::Selectors(selectors)
                },
                OwnedSelectorsOrSharedStyles::SharedWithElement(id) =>
                    SetSelectorsOrSharedStyles::SharedWithElement(id),
            }
        }
    }
}

pub mod ser {
    use std::collections::{BTreeMap, BTreeSet};

    use serde::{Deserialize, Serialize};

    use crate::structs::set::SetSelectorsOrSharedStyles;

    use super::set::SetDocumentMatches;

    #[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
    pub struct SerDocumentMatches(pub BTreeMap<SerElementKey, SerElementMatches>);

    impl From<&SetDocumentMatches> for SerDocumentMatches {
        fn from(value: &SetDocumentMatches) -> Self {
            let new_map: BTreeMap<_, _> = value.0
                .iter()
                .map(|(k, v)| {
                    debug_assert_eq!(*k, v.element.id);
                    let selectors = value.find_selectors(v.element.id)
                        .clone()
                        .into_iter()
                        .collect();
                    (SerElementKey(*k), SerElementMatches { html: v.element.html.clone(), selectors })
                }).collect();
            SerDocumentMatches(new_map)
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
    pub struct SerElementMatches {
        pub html: String,
        pub selectors: BTreeSet<String>,
    }

    #[derive(Copy, Clone, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
    pub struct SerElementKey(pub u64);

    impl Serialize for SerElementKey {
        fn serialize<S>(&self, serializer: S) -> std::result::Result<S::Ok, S::Error>
        where
            S: serde::Serializer
        {
            serializer.serialize_str(&format!("element_{}", self.0))
        }
    }

    struct SerElementKeyVisitor;

    impl<'de> serde::de::Visitor<'de> for SerElementKeyVisitor {
        type Value = SerElementKey;

        fn expecting(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
            formatter.write_str("a string in the format `element_<u64>`")
        }

        fn visit_str<E>(self, value: &str) -> std::result::Result<Self::Value, E>
        where
            E: serde::de::Error,
        {
            let id = value.strip_prefix("element_")
                .filter(|id| !id.is_empty() && id.bytes().all(|byte| byte.is_ascii_digit()))
                .and_then(|id| id.parse().ok())
                .ok_or_else(|| E::invalid_value(serde::de::Unexpected::Str(value), &self))?;
            Ok(SerElementKey(id))
        }
    }

    impl<'de> serde::Deserialize<'de> for SerElementKey {
        fn deserialize<D>(deserializer: D) -> std::result::Result<Self, D::Error>
        where
            D: serde::Deserializer<'de>,
        {
            deserializer.deserialize_str(SerElementKeyVisitor)
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub struct DebugSerDocumentMatches(pub BTreeMap<SerElementKey, DebugSerElementMatches>);

    impl From<&SetDocumentMatches> for DebugSerDocumentMatches {
        fn from(value: &SetDocumentMatches) -> Self {
            let new_map: BTreeMap<_, _> = value.0
                .iter()
                .map(|(k, v)| {
                    debug_assert_eq!(*k, v.element.id);
                    (SerElementKey(*k), DebugSerElementMatches { html: v.element.html.clone(), selectors: (&v.selectors).into() })
                }).collect();
            DebugSerDocumentMatches(new_map)
        }
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub struct DebugSerElementMatches {
        pub html: String,
        pub selectors: DebugSerSelectorsOrSharedStyles,
    }

    #[derive(Clone, Debug, PartialEq, Eq, Serialize)]
    pub enum DebugSerSelectorsOrSharedStyles {
        Selectors(BTreeSet<String>),
        SharedWithElement(u64),
    }

    impl From<&SetSelectorsOrSharedStyles> for DebugSerSelectorsOrSharedStyles {
        fn from(value: &SetSelectorsOrSharedStyles) -> Self {
            match value {
                SetSelectorsOrSharedStyles::Selectors(selectors) =>
                    DebugSerSelectorsOrSharedStyles::Selectors(selectors.iter().cloned().collect()),
                SetSelectorsOrSharedStyles::SharedWithElement(id) => DebugSerSelectorsOrSharedStyles::SharedWithElement(*id),
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::SerElementKey;

        #[test]
        fn element_key_round_trips_through_json() {
            let key = SerElementKey(u64::MAX);
            let serialized = serde_json::to_string(&key).unwrap();
            assert_eq!(serialized, "\"element_18446744073709551615\"");
            assert_eq!(serde_json::from_str::<SerElementKey>(&serialized).unwrap(), key);
        }

        #[test]
        fn element_key_deserializes_from_yaml_map_key() {
            let keys: std::collections::BTreeMap<SerElementKey, u8> =
                yaml_serde::from_str("element_42: 7").unwrap();
            assert_eq!(keys.get(&SerElementKey(42)), Some(&7));
        }

        #[test]
        fn element_key_rejects_invalid_strings() {
            for value in ["\"42\"", "\"other_42\"", "\"element_\"", "\"element_18446744073709551616\""] {
                assert!(serde_json::from_str::<SerElementKey>(value).is_err(), "accepted {value}");
            }
        }
    }
}
