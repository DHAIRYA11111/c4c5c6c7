import {readFile,writeFile,readdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const nav='<!-- POLICY_LINKS_START --><nav class="site-policy-links" aria-label="Store policies"><a href="/wholesale-fragrance-oils.html">Wholesale fragrance oils</a><a href="/returns-refunds.html">Returns, refunds & cancellations</a><a href="/shipping-delivery.html">Shipping & delivery</a><a href="/terms-conditions.html">Terms & conditions</a><a href="/privacy.html">Privacy & ordering notes</a><a href="mailto:shivpremagencies16@gmail.com">Customer support email</a></nav><!-- POLICY_LINKS_END -->';
const checkout='<p class="checkout-policy-note" data-checkout-policies>Review our <a href="/terms-conditions.html" target="_blank" rel="noopener">terms</a>, <a href="/returns-refunds.html" target="_blank" rel="noopener">return, refund & cancellation policy</a>, <a href="/shipping-delivery.html" target="_blank" rel="noopener">shipping details</a> and <a href="/privacy.html" target="_blank" rel="noopener">privacy notes</a> before placing your order. Dispatch follows successful payment verification. <strong>Delivery within India costs ₹80 per 100 ml bottle. Weight packs ship together for ₹50 for the first 100 g, plus ₹30 for each additional 100 g or part thereof. The Discovery Box ships for ₹50.</strong> Call <a href="tel:+919599777465">+91 95997 77465</a> or <a href="mailto:shivpremagencies16@gmail.com">email customer support</a>.</p>';
for(const file of (await readdir(root)).filter(f=>f.endsWith('.html')&&f!=='admin.html')){
 let html=await readFile(new URL(file,root),'utf8');
 html=html.replace(/<a\b[^>]*href="\/?admin\.html"[^>]*>[\s\S]*?<\/a>/g,'');
 html=html.replace(/href="(?:\/)?#collections">Essential oils<\/a>/gi,'href="/essential-oils.html">Essential oils</a>');
 if(html.includes('<!-- POLICY_LINKS_START -->'))html=html.replace(/<!-- POLICY_LINKS_START -->[\s\S]*?<!-- POLICY_LINKS_END -->/,nav);
 else if(html.includes('</footer>'))html=html.replace('</footer>',nav+'</footer>');
 else html=html.replace('</body>','<footer style="padding:24px">'+nav+'</footer></body>');
 if(!html.includes('href="/policy.css"'))html=html.replace('</head>','<link rel="stylesheet" href="/policy.css"></head>');
 html=html.replace(/(<form\b[^>]*id="(?:checkout-form|sample-delivery-form)"[^>]*>)([\s\S]*?)(<\/form>)/g,(all,start,body,end)=>start+body.replace(/<p class="checkout-policy-note" data-checkout-policies>[\s\S]*?<\/p>/,'')+checkout+end);
 await writeFile(new URL(file,root),html);
}
