/**
 * Minimal protobuf wire-format writer. Test support only: it builds
 * fixtures for the decoder without committing binary files.
 */
export class ProtoWriter {
  private readonly chunks: number[] = [];

  varint(field: number, value: bigint | number): this {
    this.tag(field, 0);
    this.rawVarint(BigInt.asUintN(64, BigInt(value)));
    return this;
  }

  string(field: number, value: string): this {
    return this.bytes(field, new TextEncoder().encode(value));
  }

  message(field: number, build: (writer: ProtoWriter) => void): this {
    const nested = new ProtoWriter();
    build(nested);
    return this.bytes(field, nested.finish());
  }

  bytes(field: number, value: Uint8Array): this {
    this.tag(field, 2);
    this.rawVarint(BigInt(value.length));
    this.chunks.push(...value);
    return this;
  }

  finish(): Uint8Array {
    return Uint8Array.from(this.chunks);
  }

  private tag(field: number, wireType: number): void {
    this.rawVarint(BigInt((field << 3) | wireType));
  }

  private rawVarint(value: bigint): void {
    let rest = value;
    while (rest >= 0x80n) {
      this.chunks.push(Number((rest & 0x7fn) | 0x80n));
      rest >>= 7n;
    }
    this.chunks.push(Number(rest));
  }
}
