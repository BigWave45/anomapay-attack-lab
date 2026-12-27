import { createUserKeyring, getPayAddressFromKeyring, isValidPayAddress, decodePayAddress, initSdk } from '@anomaorg/anoma-app-sdk';
let ready;
export async function initAnoma(){ ready ??= Promise.resolve().then(()=>initSdk?.()).catch(e=>({initSdk:'unavailable-in-node',error:String(e.message||e)})); return ready; }
export function identityFromSeed(seedByte){ const k=createUserKeyring(new Uint8Array(32).fill(seedByte)); const payAddress=getPayAddressFromKeyring(k); return {payAddress,valid:isValidPayAddress(payAddress),publicKeyFields:Object.keys(decodePayAddress(payAddress))}; }
export function validatePayAddress(a){ try{return {valid:isValidPayAddress(a),fields:isValidPayAddress(a)?Object.keys(decodePayAddress(a)):[]}}catch{return{valid:false,fields:[]}} }
export const settlementStatus=()=>({status:'AUTHORIZED_NOT_SETTLED',sdk:'@anomaorg/anoma-app-sdk@2.0.1',identity:'local-keyring-pay-address',settlement:'blocked-heliax-credentials',required:['Anoma Pay backend credentials','indexer credentials','Envio endpoint credentials','supported-chain funds and Permit2 approval']});
