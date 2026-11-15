/* bird-v40 localized customer interface */
import type {Metadata} from 'next';
import {Translate} from '@/components/presentation-preferences';
import {ApplianceFinder} from '@/components/appliance-finder';
export const metadata:Metadata={title:'Appliance Finder'};
export default function Finder(){return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"THE BIRD ELECTRONICS APPLIANCE FINDER"}/></div><h1><Translate k={"Find the home appliance that fits."}/></h1><p className="page-intro"><Translate k={"Start with a type, screen size or capacity, and your budget. Explore the models afterward to compare real specifications."}/></p><ApplianceFinder/></div>}
