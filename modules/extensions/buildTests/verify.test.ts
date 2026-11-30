import { generateKeyPairSync, sign } from "crypto";
import { verifyJWTAndDecode } from "../src/auth/verify";

function createSignedToken(exp: number) {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");

  const header = encode({ alg: "EdDSA", typ: "JWT" });
  const payload = encode({
    iat: Math.floor(Date.now() / 1000),
    exp,
  });
  const signingInput = `${header}.${payload}`;
  const signature = sign(
    null,
    Buffer.from(signingInput),
    privateKey
  ).toString("base64url");

  return {
    token: `${signingInput}.${signature}`,
    publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(),
  };
}

describe("verifyJWTAndDecode expiration tolerance", () => {
  test("accepts a token that has not reached its expiration time", async () => {
    const { token, publicKey } = createSignedToken(
      Math.floor(Date.now() / 1000) + 30
    );

    await expect(verifyJWTAndDecode(token, publicKey)).resolves.toMatchObject({
      payload: { exp: expect.any(Number) },
    });
  });

  test("allows a recently expired token within the clock-skew window", async () => {
    const { token, publicKey } = createSignedToken(
      Math.floor(Date.now() / 1000) - 30
    );

    await expect(verifyJWTAndDecode(token, publicKey)).resolves.toMatchObject({
      payload: { exp: expect.any(Number) },
    });
  });

  test("rejects a token that expired beyond the clock-skew window", async () => {
    const { token, publicKey } = createSignedToken(
      Math.floor(Date.now() / 1000) - 120
    );

    await expect(verifyJWTAndDecode(token, publicKey)).rejects.toThrow(
      "Expired JWT"
    );
  });
});
