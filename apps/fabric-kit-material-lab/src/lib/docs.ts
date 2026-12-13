/*
 * The docs: one entry per component (lib/docs/entries/<slug>.ts, listed in
 * lib/docs/index.ts). The page for each shows a live preview,
 * the source, how to install it, how to use it, and
 * its props. `files` are the component's own files (shown in the Code tab and
 * shipped by the registry); `shared` are Fabric Kit's shared engines it uses.
 */
export type PropDoc = { name: string; type: string; default?: string; description: string };

export type DocEntry = {
  slug: string;
  title: string;
  group: "Inputs" | "Overlays" | "Navigation" | "Display" | "Backgrounds" | "Orbs";
  description: string;
  files: string[];
  shared: string[];
  /** other Fabric Kit components this one's files import (installed with it) */
  uses?: string[];
  /** npm packages it needs */
  dependencies?: string[];
  usage: string;
  props: PropDoc[];
};

import { entries } from "./docs/index";

export const docs: DocEntry[] = entries;

export const docBySlug = (slug: string) => docs.find(d => d.slug === slug);

export const SITE_URL = "https://fabrickit.org";
