import React from 'react';
import {
  View,
  StyleSheet,
  Platform,
  ActivityIndicator
} from 'react-native';

import {Appbar, Button, Text} from 'react-native-paper';
import {useSelector} from 'react-redux';
import {useIsFocused} from '@react-navigation/native';
import XcloudApi from '../xCloud';
import {getSettings} from '../store/settingStore';
import {storage} from '../store/mmkv';
import CloudCatalog from './CloudCatalog';

const {loadQuickGame}=require('../utils/quickLaunch');

function CloudScreen({navigation,route}) {
  const token=useSelector(state=>state.streamingTokens.xCloudToken);
  const focused=useIsFocused();

  const [browse,setBrowse]=React.useState(false);
  const [game,setGame]=React.useState(null);
  const [loading,setLoading]=React.useState(true);
  const [attempt,setAttempt]=React.useState(0);

  const launching=React.useRef(false);

  React.useEffect(()=>{
    if(route.params?.keyword)setBrowse(true);
  },[route.params?.keyword]);

  React.useEffect(()=>{
    if(focused)launching.current=false;
  },[focused]);

  React.useEffect(()=>{
    if(Platform.OS!=='ios'||browse)return;

    let cancelled=false;
    setGame(null);

    if(!token){
      setLoading(false);
      return;
    }

    setLoading(true);

    const load=async()=>{
      try{
        const api=new XcloudApi(
          token.getDefaultRegion().baseUri,
          token.data.gsToken,
          'cloud'
        );

        const result=await loadQuickGame(api,storage);

        if(!cancelled){
          setGame(result?{...result,token}:null);
        }
      }catch(e){
        if(!cancelled)setGame(null);
      }finally{
        if(!cancelled)setLoading(false);
      }
    };

    load();

    return ()=>{cancelled=true;};
  },[token,attempt,browse]);

  const start=()=>{
    if(!focused||!game||!token||
       game.token!==token||launching.current)return;

    launching.current=true;

    navigation.navigate({
      name:'Stream',
      params:{
        sessionId:game.titleId,
        settings:getSettings(),
        streamType:'cloud',
        isUsbMode:false,
        usbController:null
      }
    });
  };

  if(Platform.OS!=='ios'){
    return <CloudCatalog navigation={navigation} route={route}/>;
  }

  if(browse){
    return (
      <View style={styles.container}>
        <Button icon="arrow-left" onPress={()=>{
          navigation.setParams({keyword:''});
          setBrowse(false);
        }}>
          Quick launch
        </Button>

        <CloudCatalog navigation={navigation} route={route}/>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.Content title="Cloud gaming"/>
      </Appbar.Header>

      <View style={styles.content}>
        <Text variant="headlineMedium">
          The First Descendant
        </Text>

        {loading ? (
          <ActivityIndicator style={styles.indicator}/>
        ) : game && game.token===token ? (
          <Button mode="contained" icon="play" onPress={start}>
            Play
          </Button>
        ) : (
          <>
            <Text>
              Game unavailable or connection interrupted.
            </Text>

            <Button mode="contained" onPress={()=>setAttempt(n=>n+1)}>
              Retry
            </Button>
          </>
        )}

        <Button mode="text" onPress={()=>setBrowse(true)}>
          Browse all cloud games
        </Button>
      </View>
    </View>
  );
}

const styles=StyleSheet.create({
  container:{flex:1},
  content:{
    flex:1,
    justifyContent:'center',
    padding:24,
    gap:16
  },
  indicator:{marginVertical:12}
});

export default CloudScreen;
