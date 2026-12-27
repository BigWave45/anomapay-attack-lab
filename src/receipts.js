import {generateKeyPairSync,sign,verify,createHash} from 'node:crypto';
export const canonical=v=>JSON.stringify(v,Object.keys(v).sort());
export class ReceiptSigner{constructor(){const k=generateKeyPairSync('ed25519');this.privateKey=k.privateKey;this.publicKey=k.publicKey.export({type:'spki',format:'pem'});}sign(payload){const body={...payload,payloadHash:createHash('sha256').update(canonical(payload)).digest('hex')};return{...body,algorithm:'Ed25519',publicKey:this.publicKey,signature:sign(null,Buffer.from(canonical(body)),this.privateKey).toString('base64')};}}
export function verifyReceipt(r){const{signature,publicKey,algorithm,...body}=r;return algorithm==='Ed25519'&&verify(null,Buffer.from(canonical(body)),publicKey,Buffer.from(signature,'base64'));}
