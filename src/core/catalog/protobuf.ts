/** Protobuf wire types used by the Keiyoushi index. */
export const WIRE_VARINT = 0;
export const WIRE_FIXED64 = 1;
export const WIRE_LENGTH_DELIMITED = 2;
export const WIRE_FIXED32 = 5;

export class ProtobufError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtobufError";
  }
}

export interface Tag {
  field: number;
  wireType: number;
}

/**
 * Bounds-checked reader for the protobuf wire format. It decodes without a
 * schema, so callers pick the fields they know and skip the rest.
 */
export class ProtoReader {
  private position = 0;
  private readonly decoder = new TextDecoder("utf-8");

  constructor(private readonly buffer: Uint8Array) {}

  /** Returns the next field tag, or `null` at the end of the buffer. */
  nextTag(): Tag | null {
    if (this.position >= this.buffer.length) return null;
    const key = this.varint();
    const field = Number(key >> 3n);
    const wireType = Number(key & 0x7n);
    if (field === 0) throw new ProtobufError("Invalid protobuf field number 0");
    return { field, wireType };
  }

  /** Reads an unsigned 64-bit varint. */
  varint(): bigint {
    let result = 0n;
    let shift = 0n;
    for (;;) {
      if (this.position >= this.buffer.length) {
        throw new ProtobufError("Truncated protobuf payload (varint)");
      }
      const byte = this.buffer[this.position++];
      result |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) return result;
      shift += 7n;
      if (shift > 63n) throw new ProtobufError("Protobuf varint is longer than 64 bits");
    }
  }

  bytes(): Uint8Array {
    const length = Number(this.varint());
    const end = this.position + length;
    if (end > this.buffer.length) {
      throw new ProtobufError("Truncated protobuf payload (length-delimited field)");
    }
    const slice = this.buffer.subarray(this.position, end);
    this.position = end;
    return slice;
  }

  string(): string {
    return this.decoder.decode(this.bytes());
  }

  skip(wireType: number): void {
    switch (wireType) {
      case WIRE_VARINT:
        this.varint();
        return;
      case WIRE_FIXED64:
        this.advance(8);
        return;
      case WIRE_LENGTH_DELIMITED:
        this.bytes();
        return;
      case WIRE_FIXED32:
        this.advance(4);
        return;
      default:
        throw new ProtobufError(`Unsupported protobuf wire type ${wireType}`);
    }
  }

  private advance(count: number): void {
    if (this.position + count > this.buffer.length) {
      throw new ProtobufError("Truncated protobuf payload (fixed-width field)");
    }
    this.position += count;
  }
}
