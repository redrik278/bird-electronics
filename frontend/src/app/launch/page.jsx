import './launch.css';

export const metadata={
  title:'Bird Electronics | Launching Soon',
  description:'Bird Electronics is preparing a trusted online destination for home electronics and appliances in Bangladesh.',
  robots:{index:false,follow:false},
};
const categories=[
  {id:'01',name:'Refrigerators',bn:'রেফ্রিজারেটর',desc:'Cooling & food preservation'},
  {id:'02',name:'Televisions',bn:'টেলিভিশন',desc:'Home entertainment'},
  {id:'03',name:'Air Conditioners',bn:'এয়ার কন্ডিশনার',desc:'Comfort & climate'},
  {id:'04',name:'Washing Machines',bn:'ওয়াশিং মেশিন',desc:'Everyday convenience'},
  {id:'05',name:'Kitchen Appliances',bn:'কিচেন অ্যাপ্লায়েন্স',desc:'Made for the home'},
];
export default function BirdLaunch(){return <div className="bird16">
 <header className="bird16-head"><div className="bird16-logo"><span className="bird16-emblem" aria-hidden="true">B</span><span><strong>BIRD</strong><small>ELECTRONICS</small></span></div><div className="bird16-head-note">BANGLADESH <span className="bird16-dot">●</span> EST. 2026</div></header>
 <main>
  <section className="bird16-hero"><div className="bird16-hero-copy"><div className="bird16-eyebrow"><span className="bird16-pulse"/> A NEW SHOPPING EXPERIENCE IS COMING</div><h1>Home technology.<br/><em>Thoughtfully chosen.</em></h1><p>We’re preparing Bird Electronics as a destination for everyday appliances and home technology in Bangladesh. Product prices, stock and online ordering will be available only after final verification.</p><p className="bird16-bn" lang="bn">বার্ড ইলেকট্রনিক্স শিগগিরই আসছে। পণ্যের মূল্য, স্টক ও অনলাইন অর্ডার যাচাই শেষে চালু হবে।</p><a className="bird16-button" href="#categories">Explore our categories <span aria-hidden="true">↗</span></a><div className="bird16-caption">PRELAUNCH WEBSITE · ORDERS AND PAYMENTS ARE NOT YET AVAILABLE</div></div><div className="bird16-art" aria-hidden="true"><div className="bird16-orbit orbit-one"/><div className="bird16-orbit orbit-two"/><div className="bird16-orbit orbit-three"/><div className="bird16-art-letter">B</div><div className="bird16-art-label">BIRD / ELECTRONICS <span>2026</span></div></div></section>
  <section className="bird16-category" id="categories"><div className="bird16-category-header"><span>WHAT WE&apos;RE PREPARING</span><h2>Technology for every room.</h2><p>A preview of the categories being prepared for the store. Listings do not represent confirmed inventory or availability.</p></div><div className="bird16-cards">{categories.map(c=><article className="bird16-card" key={c.id}><span className="bird16-num">{c.id}</span><h3>{c.name}</h3><p lang="bn">{c.bn}</p><small>{c.desc}</small></article>)}</div></section>
  <section className="bird16-close"><div><span className="bird16-close-kicker">OPENING IN STAGES</span><h2>Built carefully. <em>Launching responsibly.</em></h2></div><p>We’re completing supplier, pricing, warranty, delivery and checkout verification before accepting customer orders. Thank you for visiting Bird Electronics.</p></section>
 </main><footer className="bird16-footer"><div className="bird16-logo"><span className="bird16-emblem" aria-hidden="true">B</span><span><strong>BIRD</strong><small>ELECTRONICS</small></span></div><span>© 2026 Bird Electronics · Bangladesh</span><span>Products and prices are not yet published for sale.</span></footer>
 </div>}
