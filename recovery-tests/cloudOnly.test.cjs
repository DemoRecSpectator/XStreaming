const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const read=file=>fs.readFileSync(
  path.join(__dirname,'..',file),'utf8'
);

const home=read('src/pages/Home.jsx');
const app=read('src/App.tsx');
const search=read('src/pages/Search.jsx');
const settings=read('src/pages/Settings.jsx');

const start=home.indexOf('const authenticationCompleted =');
const end=home.indexOf('authRef.current = new Authentication',start);

assert.ok(start>=0&&end>start);

const complete=new Function(
  'dispatch','loggedInRef','setLoading','WebApi','log',
  home.slice(start,end)+'return authenticationCompleted;'
);

test('Cloud is the main tab and Settings remains accessible',()=>{
  assert.equal((app.match(/<Tab\.Screen\b/g)||[]).length,2);

  assert.match(
    app,
    /name="Home"[\s\S]*?component=\{HomeScreen\}[\s\S]*?tabBarLabel: t\('Xcloud'\)/
  );

  assert.match(app,/name="Settings"/);
  assert.doesNotMatch(app,/name="Cloud"|tabBarLabel: t\('Consoles'\)/);
});

test('cloud screen is hosted inside authenticated Home',()=>{
  assert.match(
    home,
    /\{isLogined \? \([\s\S]*?<CloudScreen navigation=\{navigation\} route=\{route\} \/>/
  );

  assert.match(home,/checkAuthentication\(\)/);
  assert.match(home,/startAuthflow\(redirectRef.current, loginUrl\)/);
});

test('console discovery and settings are removed',()=>{
  assert.doesNotMatch(home,/getConsoles|ConsoleItem|powerOn\(/);
  assert.doesNotMatch(settings,/XchomeSettings|xhome\.map\(/);
  assert.match(settings,/meta.name !== 'xhome_bitrate_mode'/);
});

test('search returns to retained Home route',()=>{
  assert.match(search,/name: 'Home'/);
  assert.match(search,/params: \{keyword\}/);
});

test('authentication publishes tokens and profile',async()=>{
  const actions=[];
  const ref={current:false};

  class Api {
    async getUserProfile(){return {name:'example'};}
  }

  const fn=complete(
    a=>actions.push(a),ref,()=>{},Api,{info(){}}
  );

  await fn({xCloudToken:'cloud'},'web');

  assert.equal(ref.current,true);

  assert.deepEqual(actions.map(a=>a.type),[
    'SET_STREAMING_TOKEN','SET_WEB_TOKEN','SET_LOGIN','SET_PROFILE'
  ]);
});

test('profile failure does not block cloud access',async()=>{
  const actions=[];
  const ref={current:false};

  class Api {
    async getUserProfile(){throw Error('offline');}
  }

  await complete(
    a=>actions.push(a),ref,()=>{},Api,{info(){}}
  )({xCloudToken:'cloud'},'web');

  assert.equal(ref.current,true);

  assert.deepEqual(actions.map(a=>a.type),[
    'SET_STREAMING_TOKEN','SET_WEB_TOKEN','SET_LOGIN'
  ]);
});
