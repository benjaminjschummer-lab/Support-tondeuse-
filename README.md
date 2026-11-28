# DomoScan – détecteur de domotique sur votre Wi-Fi

DomoScan analyse le réseau Wi-Fi auquel vous êtes connecté et vous dit :
1. **s'il y a de la domotique** qui tourne dessus ;
2. **de quel type** (box Home Assistant / Jeedom / Homey…, pont Philips Hue, Shelly, Tuya/Smart Life,
   Sonoff, Yeelight, Xiaomi, Somfy TaHoma, Netatmo, Sonos, Google Nest, Alexa, HomeKit, Matter, caméras…) ;
3. **si vous pouvez la piloter depuis votre téléphone**, et avec quelle appli.

Aucune dépendance : un seul fichier, `domoscan.py`, avec Python 3.8 ou plus récent.

## Sur un téléphone Android (Termux)
1. Installez **Termux** (depuis F-Droid).
2. Dans Termux :
   ```sh
   pkg install python git
   git clone https://github.com/benjaminjschummer-lab/Support-tondeuse-.git
   cd Support-tondeuse-
   python domoscan.py --web
   ```
3. Ouvrez **http://localhost:8765** dans le navigateur du téléphone et appuyez sur « Scanner mon Wi-Fi ».

## Sur un ordinateur (Windows / Mac / Linux)
```sh
python3 domoscan.py          # rapport dans le terminal
python3 domoscan.py --web    # interface web sur http://localhost:8765
python3 domoscan.py --web --lan   # interface accessible depuis votre téléphone : http://IP-du-PC:8765
python3 domoscan.py --json   # résultat brut
```
L'iPhone ne permet pas de lancer ce genre de scan : utilisez un ordinateur sur le même Wi-Fi avec `--web --lan`,
puis ouvrez l'adresse affichée dans Safari.

## Comment ça marche
Le scan dure environ 15 à 20 secondes et combine :
- **mDNS / Bonjour** (HomeKit, Matter, Hue, Shelly, ESPHome, Chromecast, Sonos, TaHoma…) ;
- **SSDP / UPnP** (nom, fabricant et modèle annoncés par les appareils) + découverte Yeelight ;
- **écoute des annonces Tuya** (UDP 6666/6667) ;
- **ports caractéristiques** sur le sous-réseau /24 (8123 Home Assistant, 1883 MQTT, 6053 ESPHome, 6668 Tuya…) ;
- **empreinte des pages web** des appareils (Jeedom, Domoticz, Tasmota, Zigbee2MQTT, Phoscon…) ;
- **fabricant de la carte réseau** (adresse MAC) quand le système le permet.

Chaque détection a un niveau de confiance (forte / moyenne / faible).

## Limites
- Seul le sous-réseau /24 de votre IP est scanné.
- Sur Android 10 et plus, la table ARP (adresses MAC) n'est pas accessible : pas d'indice fabricant.
- Certains Wi-Fi « invités » isolent les appareils entre eux : rien ne sera visible.
- Les objets Zigbee / Z-Wave / Bluetooth ne sont pas sur le Wi-Fi : on ne voit que leur **passerelle**.
- Pour piloter un appareil, il faut en général le **compte du propriétaire** ou l'appairer.
  Ne scannez et ne pilotez que des réseaux et équipements qui vous appartiennent ou pour lesquels vous avez une autorisation.
