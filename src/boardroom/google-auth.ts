export class GoogleAuth {
    private tokenEndpoint = "https://oauth2.googleapis.com/token";

    constructor(
        private email: string,
        private privateKey: string,
        private scopes: string[]
    ) { }

    private async importPrivateKey(pem: string): Promise<CryptoKey> {
        // Remove header, footer, and newlines
        const pemContents = pem
            .replace(/-----BEGIN PRIVATE KEY-----/, "")
            .replace(/-----END PRIVATE KEY-----/, "")
            .replace(/\s/g, "");

        // Base64 decode
        const binaryDerString = atob(pemContents);
        const binaryDer = new Uint8Array(binaryDerString.length);
        for (let i = 0; i < binaryDerString.length; i++) {
            binaryDer[i] = binaryDerString.charCodeAt(i);
        }

        return await crypto.subtle.importKey(
            "pkcs8",
            binaryDer.buffer,
            {
                name: "RSASSA-PKCS1-v1_5",
                hash: "SHA-256",
            },
            false,
            ["sign"]
        );
    }

    private base64UrlEncode(str: string): string {
        return btoa(str)
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
    }

    private arrayBufferToBase64Url(buffer: ArrayBuffer): string {
        let binary = "";
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return this.base64UrlEncode(binary);
    }

    async getAccessToken(): Promise<string> {
        const header = {
            alg: "RS256",
            typ: "JWT",
        };

        const now = Math.floor(Date.now() / 1000);
        const claim = {
            iss: this.email,
            scope: this.scopes.join(" "),
            aud: this.tokenEndpoint,
            exp: now + 3600,
            iat: now,
        };

        const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
        const encodedClaim = this.base64UrlEncode(JSON.stringify(claim));
        const unsignedToken = `${encodedHeader}.${encodedClaim}`;

        const key = await this.importPrivateKey(this.privateKey);
        const signature = await crypto.subtle.sign(
            "RSASSA-PKCS1-v1_5",
            key,
            new TextEncoder().encode(unsignedToken)
        );

        const encodedSignature = this.arrayBufferToBase64Url(signature);
        const jwt = `${unsignedToken}.${encodedSignature}`;

        const params = new URLSearchParams();
        params.append("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer");
        params.append("assertion", jwt);

        const response = await fetch(this.tokenEndpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
            body: params,
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error(`Failed to get access token: ${response.status} ${text}`);
        }

        const data = (await response.json()) as { access_token: string };
        return data.access_token;
    }
}
