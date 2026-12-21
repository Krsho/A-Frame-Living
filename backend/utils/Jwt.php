<?php
/*
 * Jwt – creates and checks JSON Web Tokens (JWT) with the HS256 algorithm.
 *
 * A JWT is three Base64URL texts joined by dots:   header.payload.signature
 *   header    {"alg":"HS256","typ":"JWT"}
 *   payload   the data, e.g. {"sub":2,"role":"customer","exp":1765000000}
 *   signature HMAC-SHA256(header + "." + payload, secret)
 *
 * The payload is NOT encrypted – anyone can read it – so it never contains a
 * password. What makes the token safe is the signature: only the server knows
 * the secret (config.php), so nobody else can change the payload or create a
 * new token without the signature becoming wrong.
 *
 * Used by AuthService (creates a token at login) and AuthMiddleware (checks it).
 */

class Jwt
{
    /** Creates a signed token from the payload. */
    public static function encode(array $payload, string $secret): string
    {
        $header = self::base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
        $body = self::base64UrlEncode(json_encode($payload));
        $signature = self::base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));

        return "{$header}.{$body}.{$signature}";
    }

    /**
     * Checks a token and returns its payload.
     *
     * @throws UnauthorizedException (HTTP 401) if the token is malformed, has a wrong
     *         signature, uses another algorithm, or has expired
     */
    public static function decode(string $token, string $secret): array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new UnauthorizedException('Invalid token.');
        }
        [$header, $body, $signature] = $parts;

        // 1. The header must say HS256. Accepting e.g. "alg":"none" would let anyone forge tokens.
        $headerData = json_decode(self::base64UrlDecode($header), true);
        if (($headerData['alg'] ?? null) !== 'HS256') {
            throw new UnauthorizedException('Invalid token.');
        }

        // 2. Recalculate the signature with our secret and compare.
        //    hash_equals() compares in constant time, so the comparison time reveals nothing.
        $expected = self::base64UrlEncode(hash_hmac('sha256', "{$header}.{$body}", $secret, true));
        if (!hash_equals($expected, $signature)) {
            throw new UnauthorizedException('Invalid token.');
        }

        // 3. The payload must be valid JSON and not expired ("exp" = expiry time in Unix seconds).
        $payload = json_decode(self::base64UrlDecode($body), true);
        if (!is_array($payload)) {
            throw new UnauthorizedException('Invalid token.');
        }
        if (!isset($payload['exp']) || $payload['exp'] < time()) {
            throw new UnauthorizedException('Your session has expired. Please log in again.');
        }

        return $payload;
    }

    /** Base64URL = Base64 with "-" and "_" instead of "+" and "/", and without "=" at the end (safe in URLs and headers). */
    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        return (string) base64_decode(strtr($data, '-_', '+/'), true);
    }
}
