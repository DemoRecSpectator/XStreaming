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

function createBackgroundRecovery({appState,send,inject,neutral,report,clock=global,now=Date.now}) {
  let stopped=false, pending=false, last=-Infinity, retry, previous=appState.currentState;

  async function tick(force=false) {
    if(stopped||pending||(!force&&now()-last<30000))return false;
    pending=true;last=now();

    try{
      await send();
      if(!stopped)report('keepalive OK');
      return true;
    }catch(e){
      if(!stopped)report('keepalive failed');
      return false;
    }finally{
      pending=false;
    }
  }

  function recover(){
    if(stopped||appState.currentState!=='active')return;
    inject(resumeScript);
  }

  const sub=appState.addEventListener('change',next=>{
    if(stopped||next===previous)return;
    const was=previous;previous=next;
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

  const interval=clock.setInterval(tick,5000);
  tick();

  function stop(){
    if(stopped)return;
    stopped=true;
    clock.clearInterval(interval);
    clock.clearTimeout(retry);
    sub.remove();
    inject(cancelScript);
  }

  return {tick,stop};
}

module.exports={createBackgroundRecovery,resumeScript,cancelScript};
