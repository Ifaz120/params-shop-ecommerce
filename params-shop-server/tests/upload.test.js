// Picture uploads. Cloudinary itself is faked: no test talks to a real account.
import { v2 as cloudinary } from 'cloudinary';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_IMAGE_BYTES } from '../src/modules/upload/upload.constant.js';
import { api, bearer, createAdmin, signInCustomer } from './helpers.js';

const UPLOAD = '/api/v1/uploads/images';
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

let admin;
let upload; // the fake Cloudinary
let sent; // what reached it
let failWith = null;

beforeEach(async () => {
  admin = bearer((await createAdmin()).accessToken);
  sent = null;
  failWith = null;
  upload = vi.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation((options, done) => ({
    end: (buffer) => {
      sent = { options, buffer };
      if (failWith) return done(failWith);
      done(undefined, { secure_url: 'https://res.cloudinary.com/test-cloud/a.png', public_id: 'params-shop/a', width: 10, height: 20 });
    },
  }));
});
afterEach(() => vi.restoreAllMocks());

const send = (file = png, name = 'photo.png', headers = admin) =>
  api().post(UPLOAD).set(headers).attach('image', file, name);

describe('POST /uploads/images', () => {
  it('stores a picture and answers with its address', async () => {
    const { body } = await send().expect(201);
    expect(body.data).toEqual({ url: 'https://res.cloudinary.com/test-cloud/a.png', publicId: 'params-shop/a', width: 10, height: 20 });
    expect(sent.buffer.equals(png)).toBe(true);
    expect(sent.options).toMatchObject({ folder: 'params-shop', resource_type: 'image' });
  });

  it('is admin only', async () => {
    await api().post(UPLOAD).expect(401);
    const { accessToken } = await signInCustomer();
    await send(png, 'photo.png', bearer(accessToken)).expect(403);
    expect(upload).not.toHaveBeenCalled();
  });

  it('accepts JPG and WebP too', async () => {
    await send(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]), 'a.jpg').expect(201);
    await send(Buffer.from('RIFF0000WEBPVP8 '), 'a.webp').expect(201);
  });

  it('looks at the file itself, not its name', async () => {
    await send(Buffer.from('<svg onload="alert(1)"></svg>'), 'photo.png').expect(400);
    await send(Buffer.from('just text'), 'photo.jpg').expect(400);
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a missing, extra or wrongly named file', async () => {
    await api().post(UPLOAD).set(admin).expect(400);
    await api().post(UPLOAD).set(admin).attach('file', png, 'a.png').expect(400);
    await send().attach('image', png, 'b.png').expect(400);
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a picture over the size limit', async () => {
    const big = Buffer.concat([png, Buffer.alloc(MAX_IMAGE_BYTES)]);
    await send(big).expect(413);
    expect(upload).not.toHaveBeenCalled();
  });

  it('hides Cloudinary’s own error message', async () => {
    failWith = new Error('Invalid api_key 123456');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { body } = await send().expect(502);
    expect(body.message).not.toContain('api_key');
  });
});
