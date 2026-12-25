const resumeScript = "(" + [
  "function(){",
  "if(document.hidden)return;",
  "var generation=(document.__peasyoRecovery||0)+1;document.__peasyoRecovery=generation;",
  "function report(status){try{window.ReactNativeWebView.postMessage(JSON.stringify({type:'backgroundRecovery',message:status}));}catch(e){}}",
  "Array.prototype.forEach.call(document.querySelectorAll('video,audio'),function(media){",
  "var stream=media.srcObject;if(!stream||media.ended)return;",
  "function play(){try{Promise.resolve(media.play()).catch(function(){report('play rejected');});}catch(e){report('play failed');}}",
  "if(media.paused){play();report('resume requested');}",
  "if(media.tagName!=='VIDEO')return;",
  "var time=media.currentTime;",
  "function frames(){try{return media.getVideoPlaybackQuality().totalVideoFrames;}catch(e){return undefined;}}",
  "var initial=frames();",
  "setTimeout(function(){",
  "if(document.hidden||document.__peasyoRecovery!==generation||media.srcObject!==stream||media.ended)return;",
  "if(media.currentTime!==time||(initial!==undefined&&frames()>initial)){report('video advancing');return;}",
  "if(!stream.getVideoTracks||!stream.getVideoTracks().some(function(t){return t.readyState==='live'&&!t.muted;})){report('no live unmuted video track');return;}",
  "if(media.paused){play();report('still paused');return;}",
  "try{media.srcObject=null;media.srcObject=stream;play();report('rebound original media');}catch(e){report('rebind failed');}",
  "},2500);",
  "});}",
].join('') + ")();true;";

const cancelScript = "document.__peasyoRecovery=(document.__peasyoRecovery||0)+1;true;";

function createBackgroundRecovery({
  appState,send,inject,neutral,report,
  subscribeNetwork,clock=global,now=Date.now
}) {
  let stopped=false, pending=false, nextAt=-Infinity, failures=0;
  let retry, previous=appState.currentState;
  let offline=false, reconnectPending=false;

  async function tick(force=false) {
    if(stopped||offline||pending||(!force&&now()<nextAt))
      return false;

    pending=true;
    nextAt=now()+30000;

    try{
      await send();
      failures=0;
      if(!stopped)report('keepalive OK');
      return true;
    }catch(e){
      failures=Math.min(failures+1,4);
      nextAt=now()+Math.min(30000,5000*Math.pow(2,failures-1));

      if(!stopped)report('keepalive failed');
      return false;
    }finally{
      pending=false;

      if(reconnectPending&&!stopped&&!offline){
        reconnectPending=false;
        tick(true);
      }
    }
  }

  function recover(){
    if(stopped||appState.currentState!=='active')return;
    inject(resumeScript);
  }

  const sub=appState.addEventListener('change',next=>{
    if(stopped||next===previous)return;

    const was=previous;
    previous=next;
    report('state '+next);
    clock.clearTimeout(retry);

    if(next!=='active'){
      if(was==='active'){
        neutral();
        inject(cancelScript);
        tick(true);
      }
      return;
    }

    neutral();
    tick(true);
    recover();
    retry=clock.setTimeout(recover,4000);
  });

  const unsubscribe=subscribeNetwork&&subscribeNetwork(state=>{
    if(stopped)return;

    if(state.isConnected===false){
      offline=true;
      reconnectPending=false;
      return;
    }

    if(state.isConnected!==true||!offline)return;

    offline=false;
    report('network restored');

    if(pending)reconnectPending=true;
    else tick(true);

    recover();
  });

  const interval=clock.setInterval(tick,5000);
  tick();

  function stop(){
    if(stopped)return;

    stopped=true;
    reconnectPending=false;

    clock.clearInterval(interval);
    clock.clearTimeout(retry);
    sub.remove();

    if(unsubscribe)unsubscribe();

    inject(cancelScript);
  }

  return {tick,stop,recover};
}

module.exports={createBackgroundRecovery,resumeScript,cancelScript};
