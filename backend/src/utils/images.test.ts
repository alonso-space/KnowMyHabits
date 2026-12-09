import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_IMAGE_BYTES, detectImageType, parseImageBody } from "./images.ts";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]);

test("reconoce JPEG, PNG y WebP por su firma", () => {
  assert.equal(detectImageType(jpeg), "image/jpeg");
  assert.equal(detectImageType(png), "image/png");
  assert.equal(detectImageType(webp), "image/webp");
});

test("rechaza lo que no es una imagen permitida aunque el cliente diga otra cosa", () => {
  assert.equal(detectImageType(Buffer.from("<svg onload=alert(1)>")), null);
  assert.equal(detectImageType(Buffer.from("GIF89a")), null);
  assert.equal(detectImageType(Buffer.from("RIFF....WAVE")), null);
  assert.equal(detectImageType(Buffer.alloc(0)), null);
  assert.throws(() => parseImageBody(Buffer.from("<html></html>")), { status: 400 });
});

test("sin cuerpo binario responde 415 y con una imagen devuelve el tipo detectado", () => {
  assert.throws(() => parseImageBody(undefined), { status: 415 });
  assert.throws(() => parseImageBody({ data: "x" }), { status: 415 });
  assert.deepEqual(parseImageBody(webp), { content_type: "image/webp", data: webp });
});

test("rechaza una imagen más pesada que el tope", () => {
  const big = Buffer.concat([jpeg, Buffer.alloc(MAX_IMAGE_BYTES)]);
  assert.throws(() => parseImageBody(big), { status: 400 });
});
