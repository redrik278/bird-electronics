export declare const HERO_MANIFEST:string;
export declare function imageFileType(bytes:Uint8Array):'jpg'|'png'|'webp'|null;
export declare function safeRemotePhotoUrl(url:unknown):boolean;
export declare function verifiedLocalPhoto(root:string,src:string):boolean;
export declare function readHeroCacheManifest(root:string):Record<string,string>;
export declare function resolveHeroPhoto(root:string,url:unknown,manifest:Record<string,string>):string|null;
