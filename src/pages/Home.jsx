import React from 'react';
import {StyleSheet, View, Alert} from 'react-native';
import {Text} from 'react-native-paper';
import Spinner from 'react-native-loading-spinner-overlay';
import {useIsFocused} from '@react-navigation/native';
import {useSelector, useDispatch} from 'react-redux';
import SplashScreen from 'react-native-splash-screen';
import NetInfo from '@react-native-community/netinfo';
import {useTranslation} from 'react-i18next';
import Authentication from '../Authentication';
import WebApi from '../web';
import CloudScreen from './Cloud';
import {debugFactory} from '../utils/debug';

const log = debugFactory('HomeScreen');

function HomeScreen({navigation, route}) {
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();

  const isLogined = useSelector(state => state.isLogined);
  const authentication = useSelector(state => state.authentication);
  const redirect = useSelector(state => state.redirect);

  const authRef = React.useRef(authentication);
  const redirectRef = React.useRef(redirect);
  const loggedInRef = React.useRef(isLogined);
  const loginUrlRef = React.useRef('');

  const [loading, setLoading] = React.useState(false);
  const [loadingText, setLoadingText] = React.useState('');
  const [isConnected, setIsConnected] = React.useState(true);

  React.useEffect(() => {
    SplashScreen.hide();

    return NetInfo.addEventListener(state => {
      setIsConnected(state.isConnected !== false);
    });
  }, []);

  React.useEffect(() => {
    if (!isFocused || !isConnected || loggedInRef.current) return;

    if (!authRef.current) {
      const authenticationCompleted = async (_streamingTokens, _webToken) => {
        dispatch({
          type: 'SET_STREAMING_TOKEN',
          payload: _streamingTokens
        });

        dispatch({
          type: 'SET_WEB_TOKEN',
          payload: _webToken
        });

        loggedInRef.current = true;

        dispatch({
          type: 'SET_LOGIN',
          payload: true
        });

        setLoading(false);

        try {
          const profile = await new WebApi(_webToken).getUserProfile();

          dispatch({
            type: 'SET_PROFILE',
            payload: profile
          });
        } catch (error) {
          log.info('Optional profile request failed:', String(error));
        }
      };

      authRef.current = new Authentication(authenticationCompleted);

      dispatch({
        type: 'SET_AUTHENTICATION',
        payload: authRef.current
      });
    }

    const loginUrl = route.params?.xalUrl;

    if (loginUrl && loginUrl !== loginUrlRef.current) {
      loginUrlRef.current = loginUrl;
      setLoading(true);
      setLoadingText(t('Login successful, refreshing login credentials...'));

      authRef.current.startAuthflow(redirectRef.current, loginUrl);
      return;
    }

    if (loginUrl) return;

    setLoading(true);
    setLoadingText(t('Checking login status...'));

    authRef.current.checkAuthentication().then(async isAuth => {
      if (isAuth) return;

      const redirectObj = await authRef.current._xal.getRedirectUri();

      redirectRef.current = redirectObj;

      dispatch({
        type: 'SET_REDIRECT',
        payload: redirectObj
      });

      setLoading(false);

      Alert.alert(
        t('Warning'),
        t('Login has expired or not logged in, please log in again'),
        [
          {
            text: t('Confirm'),
            onPress: () => navigation.navigate('Login', {
              authUrl: redirectObj.sisuAuth.MsaOauthRedirect,
            }),
          },
        ],
      );
    }).catch(error => {
      setLoading(false);
      Alert.alert(t('Error'), String(error));
    });
  }, [t, route.params?.xalUrl, isFocused, isConnected, dispatch, navigation]);

  return (
    <View style={styles.container}>
      <Spinner
        visible={isFocused && isConnected && loading && !isLogined}
        color="#107C10"
        textContent={loadingText}
        textStyle={styles.spinnerTextStyle}
      />

      {isLogined ? (
        <CloudScreen navigation={navigation} route={route} />
      ) : (
        <View style={styles.signedOut}>
          <Text>
            {isConnected
              ? t('Checking login status...')
              : 'Waiting for network connection...'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  signedOut: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  spinnerTextStyle: {color: '#FFF'},
});

export default HomeScreen;
