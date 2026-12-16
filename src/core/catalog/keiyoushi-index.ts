import { gunzipSync } from "node:zlib";
import { ProtoReader, ProtobufError, WIRE_LENGTH_DELIMITED, WIRE_VARINT } from "./protobuf";
import type { CatalogSource, ContentRating, RepositoryIndex } from "./types";

/*
 * Keiyoushi `index.pb` layout, verified against the live file (2026-12-16):
 *
 *   index      1 name · 2 short name · 3 fingerprint · 4 links{1 website}
 *              5 icon url · 101 list{ repeated 1 extension }
 *   extension  1 name · 2 package · 3 files{1 apk · 2 icon · 501 jar}
 *              4 lib version · 5 code · 6 version · 7 content rating
 *              repeated 8 source
 *   source     1 id (int64) · 2 name · 3 lang · 4 base url
 *
 * The decoder reads only these fields and skips anything else, so a newer
 * index with extra fields keeps working.
 */

const EXTENSION_NAME_PREFIX = /^Tachiyomi:\s*/i;

/**
 * Decodes a repository index from raw protobuf bytes or from a gzip payload
 * (Keiyoushi serves the file gzipped).
 *
 * @throws {ProtobufError} when the payload is truncated, malformed, or is not
 * a repository index.
 */
export function decodeRepositoryIndex(bytes: Uint8Array): RepositoryIndex {
  const raw = isGzip(bytes) ? gunzip(bytes) : bytes;
  const index: RepositoryIndex = { name: "", shortName: "", website: "", iconUrl: "", sources: [] };

  const reader = new ProtoReader(raw);
  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    const { field, wireType } = tag;
    if (wireType !== WIRE_LENGTH_DELIMITED) {
      reader.skip(wireType);
    } else if (field === 1) {
      index.name = reader.string();
    } else if (field === 2) {
      index.shortName = reader.string();
    } else if (field === 4) {
      index.website = decodeWebsite(reader.bytes());
    } else if (field === 5) {
      index.iconUrl = reader.string();
    } else if (field === 101) {
      index.sources.push(...decodeExtensionList(reader.bytes()));
    } else {
      reader.skip(wireType);
    }
  }

  if (!index.name && index.sources.length === 0) {
    throw new ProtobufError("The file is not a source repository index");
  }
  return index;
}

function isGzip(bytes: Uint8Array): boolean {
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function gunzip(bytes: Uint8Array): Uint8Array {
  try {
    return gunzipSync(bytes);
  } catch {
    throw new ProtobufError("Truncated or corrupt gzip payload");
  }
}

function decodeWebsite(bytes: Uint8Array): string {
  const reader = new ProtoReader(bytes);
  let website = "";
  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    if (tag.field === 1 && tag.wireType === WIRE_LENGTH_DELIMITED) website = reader.string();
    else reader.skip(tag.wireType);
  }
  return website;
}

function decodeExtensionList(bytes: Uint8Array): CatalogSource[] {
  const reader = new ProtoReader(bytes);
  const sources: CatalogSource[] = [];
  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    if (tag.field === 1 && tag.wireType === WIRE_LENGTH_DELIMITED) {
      sources.push(...decodeExtension(reader.bytes()));
    } else {
      reader.skip(tag.wireType);
    }
  }
  return sources;
}

function decodeExtension(bytes: Uint8Array): CatalogSource[] {
  const reader = new ProtoReader(bytes);
  const extension = { name: "", pkg: "", iconUrl: "", version: "", rating: "mixed" as ContentRating };
  const sources: Pick<CatalogSource, "id" | "name" | "lang" | "baseUrl">[] = [];

  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    const { field, wireType } = tag;
    if (field === 1 && wireType === WIRE_LENGTH_DELIMITED) {
      extension.name = reader.string().replace(EXTENSION_NAME_PREFIX, "");
    } else if (field === 2 && wireType === WIRE_LENGTH_DELIMITED) {
      extension.pkg = reader.string();
    } else if (field === 3 && wireType === WIRE_LENGTH_DELIMITED) {
      extension.iconUrl = decodeIconUrl(reader.bytes());
    } else if (field === 6 && wireType === WIRE_LENGTH_DELIMITED) {
      extension.version = reader.string();
    } else if (field === 7 && wireType === WIRE_VARINT) {
      extension.rating = toContentRating(reader.varint());
    } else if (field === 8 && wireType === WIRE_LENGTH_DELIMITED) {
      sources.push(decodeSource(reader.bytes()));
    } else {
      reader.skip(wireType);
    }
  }

  return sources.map((source) => ({
    ...source,
    rating: extension.rating,
    extensionName: extension.name,
    pkg: extension.pkg,
    iconUrl: extension.iconUrl,
    version: extension.version,
  }));
}

function toContentRating(value: bigint): ContentRating {
  if (value === 1n) return "safe";
  if (value === 3n) return "adult";
  return "mixed";
}

function decodeIconUrl(bytes: Uint8Array): string {
  const reader = new ProtoReader(bytes);
  let iconUrl = "";
  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    if (tag.field === 2 && tag.wireType === WIRE_LENGTH_DELIMITED) iconUrl = reader.string();
    else reader.skip(tag.wireType);
  }
  return iconUrl;
}

function decodeSource(bytes: Uint8Array): Pick<CatalogSource, "id" | "name" | "lang" | "baseUrl"> {
  const reader = new ProtoReader(bytes);
  const source = { id: "0", name: "", lang: "", baseUrl: "" };
  for (let tag = reader.nextTag(); tag; tag = reader.nextTag()) {
    const { field, wireType } = tag;
    if (field === 1 && wireType === WIRE_VARINT) {
      source.id = BigInt.asIntN(64, reader.varint()).toString();
    } else if (field === 2 && wireType === WIRE_LENGTH_DELIMITED) {
      source.name = reader.string();
    } else if (field === 3 && wireType === WIRE_LENGTH_DELIMITED) {
      source.lang = reader.string();
    } else if (field === 4 && wireType === WIRE_LENGTH_DELIMITED) {
      source.baseUrl = reader.string();
    } else {
      reader.skip(wireType);
    }
  }
  return source;
}
