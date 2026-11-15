/* bird-v40 localized customer interface */
import {AccountPanel} from '@/components/account-panel';export default function Account(){return <div className="container inner-page"><div className="page-eyebrow"><Translate k={"MY BIRD ELECTRONICS"}/></div><h1><Translate k={"Your account"}/></h1><p className="page-intro"><Translate k={"Profile, purchases and order progress in one place."}/></p><AccountPanel/></div>}
import {Translate} from '@/components/presentation-preferences';
