---
title: "Geolexica: standards terminology as open, machine-readable concepts"
date: "2026-12-09"
description: "Geolexica publishes the terminology of ISO and IEC standards as machine-readable concept registers — 2,264 concepts across three datasets, in up to 15 languages, modeled in accordance with ISO 10241-1 and browsable through the Glossarist concept browser."
---

Every standard defines the words it uses, and those definitions are the
most consulted part of the document. A term such as "geodetic datum" or
"intelligent transport system" carries a definition, a scope, a source
clause, a normative status, and translations agreed in each language of
the standard — and the reader who arrives with a question about a term
typically needs those facts in isolation, not the whole standard. Yet the
definitions are published inside the documents that contain them, and
inside the spreadsheets in which terminology committees maintain them:
the ISO/TC 211 terminology workbook is an XLSX file, the ISO/TC 204
vocabulary circulated as a spreadsheet before its content was parsed from
an ISO 14812 XML file, and each standards body maintains its own
conventions for the fields a term entry carries.

The mismatch between how terminology is maintained and how it is needed
extends to the smallest queries. A reader who wants to know whether a
term is normative, which committee owns its definition, or whether it
changed between editions holds a question that the document answers only
by reading; a term-management system that wants to ingest a committee's
vocabulary must reverse-engineer the committee's spreadsheet layout; and
a second standards body that shares a concept with the first has no way
to discover the sharing except by human reading. The register exists to
make each of those questions a lookup.

Geolexica publishes that terminology as open, machine-readable concepts.
It is a terminology register for ISO and IEC standards, and the hub of a
multi-dataset register: at the time of writing it serves 2,264 concepts
across three datasets, drawn from the ISO/TC 211 Multi-Lingual Glossary
of Terms, the ISO/TC 204 ITS Vocabulary, and the OSGeo Lexicon, in up to
fifteen languages per dataset. Each concept is a structured record — an
identifier, localized definitions with clause-level sources, terms with
their normative status — and the register is browsable as a website,
exportable as interchange formats, and consumable as data packages by any
downstream system. The service is maintained by the Enosema Foundation
and grew from the online edition of the ISO/TC 211 glossary, which the
committee's Terminology Maintenance Group maintains together with Ribose.

## The problem with terminology in documents

A definition inside a PDF has no identifier a machine can resolve and no
structure a program can query. The consequences appear wherever
terminology is used at scale.

A translator working across fifteen languages needs the term, its
definition, its normative status, and its review date for each concept;
inside a document, those facts are scattered across the clause structure,
and across editions. A conformance checker needs to know which
definitions are normative and which are informative, and which source
clause each definition descends from; inside a document, that lineage is
implicit. A standards body revising an edition needs to know which
concepts changed and which terms were added; inside a workbook, that
history is a diff of rows. And a system that wants to cross-reference two
standards which share concepts — a common situation between related
committees — must first discover that the concepts are the same, because
nothing in either document says so in a form a computer reads.

The committee workflows show the cost from the inside. The ISO/TC 211
termbase is maintained as an official terminology workbook, and the
project's extraction tool exists to lift the terms out of that workbook
into structured documents. The ISO/TC 204 data was originally imported
from the committee's multi-lingual glossary spreadsheet, and later parsed
from an ISO 14812 XML file. Each import is a translation between the
committee's working format and a machine-readable model — precisely the
translation that a published concept register performs once, for every
consumer, instead of once per consumer.

## The concept model

Geolexica's records follow the Glossarist Concept Model, version 3, a
concept-centered model stated as compliant with ISO 10241-1, the standard
for terminological entries in standards. The model is aligned with the
terminology standards a register must interoperate with: ISO 704 for
terminology work, ISO 30042 (TBX) for termbase interchange, ISO 12620
for data categories, ISO 25964 (SKOS) for thesauri and concept schemes,
ISO 19135 for registration of items, ISO 639 and ISO 15924 for language
and script codes, and ISO 24229 for codes for writing systems. The model
is also stated to be fully compatible with the data of the IEC
Electropedia, the IEC's own vocabulary publication.

A concept in the register is stored as a single YAML document named by
its UUID — a multi-document stream in which the managed concept and its
localized realizations travel together. One file per concept is a
deliberate property of the register: a terminology change is a change to
one identifiable file, reviewable in isolation, diffable in the dataset
repository, and attributable to the entry it concerns, rather than a row
shift in a workbook. The model's fields carry the
facts the document form scatters: each concept has an identifier and a
domain assignment; each language carries its own localized concept, so
the Arabic, Chinese, Japanese, Korean, and other editions are first-class
siblings of the English one; definitions carry sources classified as
authoritative or lineage, with clause references and links to the
standards; and each term carries its designation, normative status,
language code, entry status, and review dates. A consumer of the data can
therefore ask the questions the document form cannot answer mechanically:
which terms are normative, which definition descends from which clause,
which languages a concept is defined in, and which concepts are related.

The review fields deserve their own statement, because they are what
make a register maintainable rather than merely published. Every entry
carries the dates it was added, confirmed, and amended, and the entry's
status — from proposed through retired — is part of the record. A
terminology register is a living instrument: committees add concepts,
revise definitions, and retire terms, and a register that could not
express that history would either falsify it or lose it. Geolexica's
entries carry it, and the register's cross-references — the
broader, narrower, and related relations among concepts — are declared
fields, so the concept system's structure is data rather than prose.

## The datasets

The hub serves registers maintained by their communities, and each
dataset carries its own governance.

The ISO/TC 211 Multi-Lingual Glossary of Terms is the largest: roughly
1,500 concepts in fifteen languages — English, Arabic, Chinese, Danish,
Dutch, Finnish, French, German, Japanese, Korean, Malay, Polish, Russian,
Spanish, and Swedish — maintained by the committee's Terminology
Maintenance Group as the register manager. The dataset has been published
as a GCR package since the register's first release, and the current
release carries the package version and date of the register.

The ISO/TC 204 ITS Vocabulary descends from the committee's glossary and
is published as a lineage of editions rather than a single snapshot. The
register serves the vocabulary of ISO 14812 in its editions: 319 concepts
in the 2022 edition, 313 in the 2025 edition, and a draft third edition
of 383 concepts. The hub currently serves the 2025 edition as its own
package, and the lineage is not incidental data — a term's behavior
across editions is exactly what a user of a vocabulary asks about, and
the register models it explicitly.

The OSGeo Lexicon contributes roughly 450 concepts in English from the
Open Source Geospatial Foundation's Lexicon Committee, and the IEC
Electropedia (IEV) is configured as a dataset with its owner and thirteen
languages declared; its data is temporarily removed from the public hub
while it is under review, and the site states that fact rather than
serving a partial vocabulary.

## Packages and the browser

The datasets are published as packages: GCR archives attached to the
register repositories' releases — the ISO/TC 211 package is published in
GCR Package format, version 1.1.0, and the ISO/TC 204 and OSGeo packages
follow the same form. The hub fetches the packages at build time, and
the underlying concept YAML is public in each dataset's repository, so a
consumer can work either from the packaged release or from the source
documents that compose it. The package and the repository are two views
of one artifact, and the version attached to the package is the
register's statement of which state of the terminology a consumer holds.

Browsing is provided by the Glossarist Concept Browser, a statically
deployable terminology browser installed from npm and configured by YAML.
The browser resolves cross-references among concepts, visualizes concept
relations as graphs, browses multiple languages side by side, validates
datasets with SHACL, and exports in Turtle, JSON-LD, and TBX — the
interchange formats that let the register's terminology flow into
semantic-web tooling, terminology management systems, and standard
publishing pipelines. The validation matters as much as the browsing: a
dataset is checked against shapes that encode the model's requirements
before it is served, so a malformed concept is caught at publication
rather than by the first consumer that reads it. The exports matter for
the same reason at the other end: TBX is the termbase interchange format
that terminology management systems ingest, Turtle and JSON-LD are the
forms semantic-web tooling consumes, and a register that emits both is a
register that does not require its consumers to write a converter first.
The browser builds to a static directory, and the
Geolexica site is deployed from it: the site is built with the current
Ribose publishing stack — Astro 7 with static output, Vite 8, Vue
islands, and Tailwind 4 — and prerenders roughly 2,300 HTML pages from
the datasets' content, deployed to GitHub Pages. Search, statistics, the
concept graph, and the about pages are all features of the same static
build, which means the register's data and its documentation are
produced from one source and cannot disagree.

## The ecosystem

Geolexica is the publication target of the Glossarist ecosystem, which
provides the tools that maintain concept systems across languages: the
Glossarist Ruby and JavaScript libraries, Glossarist Desktop for table
editing, and the Concept Browser for publication. The Glossarist
documentation states the model's provenance plainly — built on ISO 704,
ISO 10241-1, and ISO 12620, and proven at ISO, OIML, and IUPAC scale —
and Geolexica is where the results of that work become public registers.
The split of responsibility is deliberate: the tools and the model are
maintained and versioned as software, and the registers are maintained
and versioned by the committees that own their nomenclature, with the
register's release recording which state of which dataset was published
when. A committee therefore adopts the standard model once and owns its
content continuously, rather than commissioning a system per edition.

The project's own lineage is visible in its organization: the legacy
Geolexica site and server components, the TC 211 workbook extraction tool
that lifts the committee's XLSX into concept documents, and the desktop
editor that preceded Glossarist Desktop are all published as open-source
components, and the register's operation as a service of the Enosema
Foundation is stated on the site. What began as the online edition of one
committee's glossary is now a multi-dataset hub with a defined data
model, a defined package format, and a defined browser.

## Availability

Geolexica's datasets are public in the organization's repositories, and
their releases are GCR packages on the dataset repositories; the Concept
Browser and the site tooling are open-source software under the MIT
license; and the register itself is at www.geolexica.org, where the
datasets, the languages, and the concept graph are browsable. The
datasets remain the property of their owners and are served with their
permission, as the site states — the register publishes the terminology
as its communities maintain it, and the provenance of each concept,
definition, and term is carried in the record itself. A standards body
that maintains its terminology has, in Geolexica, a publication path
from its working spreadsheet to a machine-readable register that its own
users and other standards systems can query — and a reader with a
question about a term has an answer that is one lookup away.
