const routes={train:['learn','train'],play:['play','random'],solver:['tools','solver'],arrange:['tools','arrange']};
module.exports=async function chooseMode(page,key,touch=false){
 const [group,id]=routes[key],action=touch?'tap':'click';
 await page.locator('#nav [data-a="hub:'+group+'"]')[action]();
 await page.locator('#dialog [data-a="go:'+id+'"]')[action]();
};
