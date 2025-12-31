
declare var CryptoJS: any;

// A constant key for the application instance. 
// In a real server-side app this would be a secret env variable. 
// Here it prevents simple text reading in LocalStorage.
const ENCRYPTION_KEY = "KEPOS_SECURE_POS_V1_2024"; 

export const secureEncrypt = (data: any): string => {
    try {
        if (typeof CryptoJS === 'undefined') return JSON.stringify(data);
        const jsonString = JSON.stringify(data);
        return CryptoJS.AES.encrypt(jsonString, ENCRYPTION_KEY).toString();
    } catch (e) {
        console.error("Encryption failed", e);
        return JSON.stringify(data); // Fallback
    }
};

export const secureDecrypt = (ciphertext: string): any => {
    try {
        if (typeof CryptoJS === 'undefined') return JSON.parse(ciphertext);
        const bytes = CryptoJS.AES.decrypt(ciphertext, ENCRYPTION_KEY);
        const decryptedData = bytes.toString(CryptoJS.enc.Utf8);
        if (!decryptedData) throw new Error("Decryption empty");
        return JSON.parse(decryptedData);
    } catch (e) {
        // Fallback: The data might not be encrypted (migration phase)
        try {
            return JSON.parse(ciphertext);
        } catch (jsonError) {
            console.error("Decryption and JSON parse failed", e);
            return null;
        }
    }
};

export const generateRecordHash = (record: any, previousHash: string = "GENESIS"): string => {
    try {
        if (typeof CryptoJS === 'undefined') return "NO_CRYPTO_LIB";
        
        // Create a string representation of the critical data + previous hash
        // This ensures the chain cannot be broken without invalidating subsequent hashes
        const payload = JSON.stringify({
            id: record.id,
            total: record.total,
            date: record.date,
            prev: previousHash
        });
        
        return CryptoJS.SHA256(payload).toString();
    } catch (e) {
        return "HASH_ERROR";
    }
};
