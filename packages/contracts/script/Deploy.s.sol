// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {TraderRegistry} from "../src/TraderRegistry.sol";
import {PaymentRouter} from "../src/PaymentRouter.sol";
import {DecisionPointer} from "../src/DecisionPointer.sol";
import {AccessGate} from "../src/AccessGate.sol";

/// @notice Deploys the four Tape contracts. If USDC_ADDRESS is unset (local dev),
///         a MockUSDC is deployed first. Writes a JSON addresses file to
///         packages/contracts/deployments/<chainId>.json for the backend + web to read.
contract Deploy is Script {
    function run() external {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(pk);
        address treasury = vm.envOr("TREASURY_ADDRESS", deployer);
        address pinner = vm.envOr("PINNER_ADDRESS", deployer);
        address usdcEnv = vm.envOr("USDC_ADDRESS", address(0));

        vm.startBroadcast(pk);

        address usdc = usdcEnv;
        if (usdc == address(0)) {
            MockUSDC mock = new MockUSDC();
            // Seed the deployer with 1M USDC for local demos.
            mock.mint(deployer, 1_000_000 * 10 ** 6);
            usdc = address(mock);
        }

        TraderRegistry registry = new TraderRegistry(deployer);
        PaymentRouter router = new PaymentRouter(usdc, deployer, treasury);
        DecisionPointer pointer = new DecisionPointer(deployer);
        AccessGate gate = new AccessGate(address(registry), address(router), address(pointer), deployer);

        router.setAccessGate(address(gate));
        pointer.setPinner(pinner, true);

        vm.stopBroadcast();

        // Write addresses to a versioned JSON for downstream apps to consume.
        string memory chainKey = vm.toString(block.chainid);
        string memory json = string.concat(
            "{\n",
            '  "chainId": ', chainKey, ",\n",
            '  "deployer": "', vm.toString(deployer), '",\n',
            '  "USDC": "', vm.toString(usdc), '",\n',
            '  "TraderRegistry": "', vm.toString(address(registry)), '",\n',
            '  "PaymentRouter": "', vm.toString(address(router)), '",\n',
            '  "DecisionPointer": "', vm.toString(address(pointer)), '",\n',
            '  "AccessGate": "', vm.toString(address(gate)), '"\n',
            "}\n"
        );
        string memory path = string.concat("./deployments/", chainKey, ".json");
        vm.writeFile(path, json);

        console.log("---- Tape deployed ----");
        console.log("USDC:           ", usdc);
        console.log("TraderRegistry: ", address(registry));
        console.log("PaymentRouter:  ", address(router));
        console.log("DecisionPointer:", address(pointer));
        console.log("AccessGate:     ", address(gate));
        console.log("Wrote:          ", path);
    }
}
