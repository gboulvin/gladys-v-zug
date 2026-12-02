# V-ZUG

V-ZUG home appliances: state, current program, remaining time

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **V-ZUG** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in **Appliance addresses**: the local IP addresses (or host names) of your V-ZUG appliances, separated by commas (find them in the V-ZUG-Home app or on your router; a fixed address is best). Click **Test the connection**: it tells how many appliances answered. The integration talks to the appliances directly on your home network (local API): no account, no cloud. Then open the Discovery tab and add the appliances found.

## Devices

Each appliance gives one device with: **Running** (on/off), **State** (`running` or `standby`), **Current program** and **Remaining time** (seconds). They are read every **Refresh interval** seconds (5 minutes by default, one minute at best).

## Scenes and dashboards

- **Triggers**: _Program started_, _Program finished_ and _Appliance unreachable_, with an appliance filter and the variables `device_name` and `program`.
- **Action**: _Refresh an appliance_ reads it now and returns `reachable`, `state`, `program` and `remaining_seconds`.
- **Widget**: _V-ZUG appliances_ shows the state, program and time left of each appliance, with a Refresh button.

## Limits

The appliances are read-only (no remote start). The local API replies differ between models and firmwares: if an appliance is not found or shows no program, open an issue with the integration logs.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-v-zug/issues).
