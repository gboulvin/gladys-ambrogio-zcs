# Ambrogio (ZCS)

Control your Ambrogio (ZCS) robotic lawn mowers from Gladys, through the ZCS cloud.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Ambrogio (ZCS)** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **ZCS client key** and **Application token**: the credentials of your ZCS cloud account (the service used by the Ambrogio / Techline / Wiper Connect apps);
- **Mower IMEI(s)**: the IMEI of the Connect module of each mower, separated by commas;
- **Refresh interval**: how often the mowers are read (60 s minimum, 300 s by default).

Use **Test the ZCS cloud** to check the credentials. The integration works through the cloud only: no local connection exists.

## Usage

Open the Discovery tab: one device per IMEI is offered. Each mower has three features: **Mowing** (switch: on starts mowing, off sends the mower back to the station), **State** (charge, work, pause, fail...) and **Error code** (`0` when none). A sleeping mower is woken up by SMS before a command; this can take a couple of minutes. The **Wake up a mower** button in the Configuration tab does it on demand.

## Scenes and dashboards

**Triggers**: _Mower state changed_ (filter by mower and new state), _Mower error_ (new error code) and _Mower offline_. The first reading after a start only sets a baseline and fires nothing.

**Actions**: _Send a command to a mower_ (mow now, back to the station, cut the border, wake up; output `sent`) and _Refresh a mower_ (outputs `state`, `error_code`, `connected`).

**Widget**: _Mower_ shows the live mowing switch, the state, the connection, the error code and the position, with _Mow now_ and _Back to the station_ buttons. Pick the mower in the widget settings (the first one by default).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-ambrogio-zcs/issues).
