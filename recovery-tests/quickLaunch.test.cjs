const test=require('node:test');
const assert=require('node:assert/strict');

const {
  CACHE_KEY,
  resolveListedGame,
  findQuickGame,
  loadQuickGame
}=require('../src/utils/quickLaunch');

const entries=[
  {titleId:'live-id',details:{productId:'product-1'}}
];

const products=[
  {ProductTitle:'The First Descendant',productId:'product-1'}
];

test('discovers exact title from authorized catalogue',()=>{
  assert.deepEqual(findQuickGame(products,entries),{
    productId:'product-1',
    titleId:'live-id'
  });
});

test('unrelated titles and unavailable games are rejected',()=>{
  assert.equal(findQuickGame([{
    ProductTitle:'The First Descendant DLC',
    productId:'product-1'
  }],entries),null);

  assert.equal(findQuickGame(products,[]),null);
});

test('uses current title ID after catalogue changes',()=>{
  assert.deepEqual(resolveListedGame([{
    titleId:'new-id',
    details:{productId:'PRODUCT-1'}
  }],'product-1'),{
    productId:'product-1',
    titleId:'new-id'
  });
});

test('ambiguous and missing IDs are rejected',()=>{
  assert.equal(resolveListedGame([
    ...entries,
    {titleId:'other',details:{productId:'product-1'}}
  ],'product-1'),null);

  assert.equal(resolveListedGame([
    {details:{productId:'product-1'}}
  ],'product-1'),null);
});

test('cached product avoids metadata hydration',async()=>{
  const api={
    getTitles:async timeout=>{
      assert.equal(timeout,12000);
      return {results:entries};
    },
    getGamePassProducts(){
      throw Error('unnecessary');
    }
  };

  const result=await loadQuickGame(api,{
    getString:key=>{
      assert.equal(key,CACHE_KEY);
      return 'product-1';
    }
  });

  assert.equal(result.titleId,'live-id');
});

test('first launch caches verified product ID only',async()=>{
  let saved;

  const api={
    getTitles:async()=>({results:entries}),
    getGamePassProducts:async(list,opts)=>{
      assert.equal(list,entries);
      assert.deepEqual(opts,{
        timeout:12000,
        includeOfficial:false
      });
      return products;
    }
  };

  const game=await loadQuickGame(api,{
    getString:()=>null,
    set:(key,value)=>{saved=[key,value];}
  });

  assert.equal(game.titleId,'live-id');
  assert.deepEqual(saved,[CACHE_KEY,'product-1']);
});

test('stale cache cannot launch unavailable game',async()=>{
  const result=await loadQuickGame({
    getTitles:async()=>({results:[]})
  },{
    getString:()=> 'product-1'
  });

  assert.equal(result,null);
});

test('cache failures do not block live launch',async()=>{
  const game=await loadQuickGame({
    getTitles:async()=>({results:entries}),
    getGamePassProducts:async()=>products
  },{
    getString(){throw Error('storage');},
    set(){throw Error('storage');}
  });

  assert.equal(game.titleId,'live-id');
});
