export declare const V36_FIELD_KEYS: ReadonlyArray<string>;
export declare function validProductId(id:unknown):boolean;
export declare function validImageUrl(value:unknown,allowEmpty?:boolean):boolean;
export declare function validateV36Product(input:Record<string,unknown>,current:Record<string,unknown>):{
 expectedVersion:string;title:string;brand:string;model:string;category:string;
 priceBdt:number;compareAtBdt:number|null;availableStock:number;shortDescription:string;fullDescription:string;
 specifications:Record<string,string>;galleryImages:string[];imageUrl:string;badge:string;featured:boolean;
 seoTitle:string;seoDescription:string;warrantyDetails:string;deliveryNotes:string;
 supplierVerified:boolean;warrantyVerified:boolean;imageRightsVerified:boolean;active:boolean;imageChanged:boolean;
};
