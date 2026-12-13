"""Offline HTML fixture tests for the four official Bangladesh source parsers."""
import importlib.util, json, pathlib, unittest
p = pathlib.Path(__file__).with_name('sync_official_brands.py')
spec = importlib.util.spec_from_file_location('bird_official_sync', p)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class OfficialSourceTests(unittest.TestCase):
    def test_haier_primary_model_price_and_image(self):
        html = '''<html><head><meta property="og:image" content="https://image.haier.com/bd/tvs/model-photo.png"></head>
        <body><h1>75 inch HQLED TV</h1><script>"pname":"75 inch HQLED TV", "modelno":"H75P7UX", "mop_price":"149900"</script></body></html>'''
        a=mod.parse_haier(html,'https://www.haier.com/bd/tvs/h75p7ux.shtml')
        self.assertEqual((a[0]['model'],a[0]['referencePrice'],a[0]['category']),('H75P7UX',149900,'televisions'))
        self.assertEqual(a[0]['stock'],0)
        self.assertEqual(a[0]['price'],0)
        self.assertEqual(a[0]['image'],'https://image.haier.com/bd/tvs/model-photo.png')

    def test_walton_fridge_listing(self):
        html='''<div class="single-prodcut"><h6><a href="https://waltonbd.com/refrigerator-freezer/direct-cool-refrigerator/wnh-3h6-gdel-dd-inverter?sort=pd.name">WNH-3H6-GDEL-DD (INVERTER)</a></h6><div class="image"><img src="https://waltonbd.com/image/cache/catalog/wnh-3h6.jpg"></div><div class="price-area"><p class="price-style">Tk.66,990</p></div></div>'''
        a=mod.parse_walton(html,'https://waltonbd.com/refrigerator-freezer/direct-cool-refrigerator','refrigerators')
        self.assertEqual(len(a),1)
        self.assertEqual(a[0]['model'],'WNH-3H6-GDEL-DD')
        self.assertEqual(a[0]['referencePrice'],66990)

    def test_vision_next_data(self):
        d={'product':{'id':'fixture-model-1','slug':'vision-blender-mixer-123','title':'VISION Blender Mixer 123','category':'Blender','categorySlug':'blenders','brand':'Vision','image':'https://vision.com.bd/assets/mixer.png','price':1700}}
        html='<script>flight.push("'+json.dumps(d).replace('"','\\"')+'")</script>'
        a=mod.parse_vision(html,'https://vision.com.bd/kitchen-appliances/blenders')
        self.assertEqual(len(a),1)
        self.assertEqual(a[0]['referencePrice'],1700)
        self.assertEqual(a[0]['category'],'blenders')

    def test_hisense_product_card(self):
        html='''<li class="item product product-item"><a href="https://hisense.com.bd/hisense-43a4s.html"><img src="https://hisense.com.bd/media/tv43.jpg"></a><a class="product-item-link" href="https://hisense.com.bd/hisense-43a4s.html">Hisense 43A4S 43 inch Smart TV</a><span data-price-amount="36876"></span></li>'''
        a=mod.parse_hisense(html,'https://hisense.com.bd/tv.html','televisions')
        self.assertEqual(len(a),1)
        self.assertEqual(a[0]['referencePrice'],36876)
        self.assertEqual(a[0]['price'],0)

    def test_sitemap_namespaces(self):
        xml='''<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://www.haier.com/bd/tvs/h75p7ux.shtml</loc></url></urlset>'''
        self.assertEqual(mod.sitemap_locs(xml),['https://www.haier.com/bd/tvs/h75p7ux.shtml'])

    def test_official_seed_fallback(self):
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        with TemporaryDirectory() as tmp:
            fp=pathlib.Path(tmp)/'official.csv'
            fp.write_text('brand,sourceUrl\nHaier,https://www.haier.com/bd/water-heaters/es30h-ck3-bd-.shtml\n',encoding='utf-8')
            with patch.object(mod,'SEED',fp):
                links=mod.seed_official_urls(['haier'])
            self.assertTrue(any('es30h-ck3-bd-' in url for _,url,_ in links))
            self.assertTrue(all(source=='haier' for source,url,cat in links))

    def test_failure_does_not_mark_page_visited(self):
        from tempfile import TemporaryDirectory
        from types import SimpleNamespace
        from unittest.mock import patch
        with TemporaryDirectory() as d:
            root=pathlib.Path(d)
            good='https://www.haier.com/bd/tvs/h75p7ux.shtml'
            bad='https://www.haier.com/bd/tvs/inaccessible.shtml'
            class FakeClient:
                def __init__(self,delay):self.errors=[]
                def get(self,url,*args):
                    if url==bad:self.errors.append('403 blocked '+url);return ''
                    return '<meta property="og:image" content="https://image.haier.com/bd/tvs/model.png"><h1>Haier 75 TV</h1><script>"modelno":"H75P7UX","mop_price":"149900"</script>'
            q=([('haier',good,''),('haier',bad,'')],{'haier':2})
            with patch.object(mod,'OUT',root/'research.json'),patch.object(mod,'REPORT',root/'report.json'),patch.object(mod,'CHECKPOINT',root/'checkpoint.json'),patch.object(mod,'Throttled',FakeClient),patch.object(mod,'build_queue',return_value=q):
                mod.run(SimpleNamespace(brands='haier',resume=False,delay=1,max_pages=10,max_models=1000))
                report=json.loads((root/'report.json').read_text())
                state=json.loads((root/'checkpoint.json').read_text())
                self.assertEqual(report['byBrand']['Haier'],1)
                self.assertEqual(report['bySource']['haier']['failed'],1)
                self.assertEqual(report['complete'],False)
                self.assertIn(good,state['visited'])
                self.assertNotIn(bad,state['visited'])


    def test_robots_http_200_allow_and_disallow(self):
        from io import BytesIO
        from unittest.mock import patch
        class Response:
            status=200
            def __init__(self, body, url):self.data=BytesIO(body.encode());self.url=url
            def __enter__(self):return self
            def __exit__(self,*a):return False
            def read(self,n):return self.data.read(n)
            def geturl(self):return self.url
        def fake(req,timeout=18):
            self.assertIn('BirdElectronicsResearchBot',req.headers['User-agent'])
            return Response('User-agent: *\nDisallow: /bd/private\nAllow: /bd/tvs\n',req.full_url)
        with patch.object(mod,'urlopen',side_effect=fake):
            client=mod.Throttled(1)
            self.assertTrue(client.allowed('https://www.haier.com/bd/tvs/h75p7ux.shtml'))
            self.assertFalse(client.allowed('https://www.haier.com/bd/private/internal.shtml'))
            self.assertEqual(client.robots_status['www.haier.com']['status'],'fetched')

    def test_robots_404_means_no_published_file(self):
        from unittest.mock import patch
        from urllib.error import HTTPError
        def no_robots(req,timeout=18):raise HTTPError(req.full_url,404,'Not Found',None,None)
        with patch.object(mod,'urlopen',side_effect=no_robots):
            client=mod.Throttled(1)
            self.assertTrue(client.allowed('https://waltonbd.com/refrigerator-freezer/no-frost-refrigerator'))
            self.assertEqual(client.robots_status['waltonbd.com']['status'],'not_found')

    def test_robots_403_does_not_get_bypassed(self):
        from unittest.mock import patch
        from urllib.error import HTTPError
        def denied(req,timeout=18):raise HTTPError(req.full_url,403,'Forbidden',None,None)
        with patch.object(mod,'urlopen',side_effect=denied):
            client=mod.Throttled(1)
            self.assertFalse(client.allowed('https://hisense.com.bd/refrigerator.html'))
            self.assertEqual(client.robots_status['hisense.com.bd']['status'],'unavailable')

    def test_unavailable_robots_fails_closed(self):
        from unittest.mock import patch
        from urllib.error import URLError
        with patch.object(mod,'urlopen',side_effect=URLError('DNS unavailable')):
            client=mod.Throttled(1)
            self.assertFalse(client.allowed('https://www.haier.com/bd/tvs/h75p7ux.shtml'))
            self.assertEqual(client.robots_status['www.haier.com']['status'],'unavailable')

    def test_html_disguised_as_robots_is_rejected(self):
        from io import BytesIO
        from unittest.mock import patch
        class Response:
            status=200
            def __init__(self,url):self.url=url
            def __enter__(self):return self
            def __exit__(self,*a):return False
            def geturl(self):return self.url
            def read(self,n):return b'<!DOCTYPE html><html><body>WAF challenge</body></html>'
        with patch.object(mod,'urlopen',side_effect=lambda req,timeout=18:Response(req.full_url)):
            client=mod.Throttled(1)
            self.assertFalse(client.allowed('https://www.haier.com/bd/tvs/h75p7ux.shtml'))

    def test_wrong_host_blocked(self):
        from unittest.mock import patch
        with patch.object(mod,'urlopen') as fetch:
            client=mod.Throttled(1)
            self.assertFalse(client.allowed('https://example.com/bd/tvs/h75p7ux.shtml'))
            fetch.assert_not_called()

    def test_reject_unattributed_or_singer(self):
        self.assertIsNone(mod.candidate('Singer','Singer Washing Machine','ABC123','washing-machines',13000,'https://example.com'))
        self.assertIsNone(mod.candidate('Rangs','Rangs TV','ABC123','televisions',13000,'https://example.com'))
        self.assertIsNone(mod.candidate('Haier','Haier TV','ABC123','televisions',13000,'http://example.com'))

if __name__=='__main__':unittest.main()
