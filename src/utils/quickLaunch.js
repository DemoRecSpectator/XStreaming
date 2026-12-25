const CACHE_KEY='peasyo.quickLaunch.firstDescendant.product';
const TARGET='the first descendant';

const normal=value=>
  typeof value==='string'?value.trim().toLowerCase():'';

function resolveListedGame(entries,productId){
  if(!normal(productId)||!Array.isArray(entries))return null;

  const matches=entries.filter(entry=>
    normal(entry?.details?.productId)===normal(productId)&&
    typeof entry?.titleId==='string'&&entry.titleId.trim()
  );

  const ids=[...new Set(matches.map(entry=>entry.titleId.trim()))];

  return ids.length===1?{productId,titleId:ids[0]}:null;
}

function findQuickGame(products,entries){
  if(!Array.isArray(products))return null;

  const matches=products
    .filter(product=>normal(product?.ProductTitle)===TARGET)
    .map(product=>resolveListedGame(entries,product.productId))
    .filter(Boolean);

  const ids=[...new Set(matches.map(game=>game.titleId))];

  return ids.length===1?matches[0]:null;
}

async function loadQuickGame(api,storage){
  const response=await api.getTitles(12000);
  const entries=response?.results;

  if(!Array.isArray(entries)||!entries.length)return null;

  let cached;

  try{
    cached=storage.getString(CACHE_KEY);
  }catch(e){}

  const known=resolveListedGame(entries,cached);

  if(known)return known;

  const products=await api.getGamePassProducts(entries,{
    timeout:12000,
    includeOfficial:false
  });

  const game=findQuickGame(products,entries);

  if(game){
    try{
      storage.set(CACHE_KEY,game.productId);
    }catch(e){}
  }

  return game;
}

module.exports={
  CACHE_KEY,
  resolveListedGame,
  findQuickGame,
  loadQuickGame
};
