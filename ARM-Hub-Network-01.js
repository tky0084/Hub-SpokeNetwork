{
    "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
    "contentVersion": "1.0.0.0",
    "parameters": {
        "Hub-Vnet-name": {
            "defaultValue": "vnet-hub-prod-network-01",
            "type": "String"
        },
        "vnetAddressPrefix": {
          "type": "string",
          "defaultValue": "10.0.0.0/23",
            "metadata": {
              "description": "CIDRは/23としてください"
            }
        },
        "PublicIPName_AzureFirewall": {
            "defaultValue": "pip-hub-prod-azfw-01",
            "type": "String"
        },
        "azureFirewalls_name": {
            "defaultValue": "azf-hub-prod-outbound-01",
            "type": "String"
        },
        "firewallPolicies_name": {
            "defaultValue": "afwp-hub-prod-outbound-01",
            "type": "String"
        },
        "VGW_name": {
            "defaultValue": "vgw-hub-prod-network-01",
            "type": "String"
        },
        "PublicIPName_VGW": {
            "defaultValue": "pip-hub-prod-vgw-01",
            "type": "String"
        },
        "dnsResolvers_name": {
            "defaultValue": "dnsrz-hub-prod-network-01",
            "type": "String"
        },
        "dnsForwardingRulesets_name": {
            "defaultValue": "dnsfrs-hub-prod-network-01",
            "type": "String"
        },
        "routeTables_name": {
            "defaultValue": "rt-spoke-prod-default-01",
            "type": "String"
        },
        "routeTablesNexthopIpaddress": {
            "defaultValue": "10.0.0.4",
            "type": "String"
        },
        "Log Analytics_workspaces_name": {
            "defaultValue": "log-hub-prod-prod-network-01",
            "type": "String"
        }
    },
    "variables": {
      "Huboctets": "[split(parameters('vnetAddressPrefix'), '.')]",
      "Huboctet1": "[variables('Huboctets')[0]]",
      "Huboctet2": "[variables('Huboctets')[1]]",
      "Huboctet3": "[variables('Huboctets')[2]]",
      "Huboctet4": "[variables('Huboctets')[3]]",
      "HubIPbase": "[concat(variables('Huboctet1'), '.', variables('Huboctet2'), '.', variables('Huboctet3'))]"
    },
    "resources": [
        {
            "type": "Microsoft.Network/routeTables",
            "apiVersion": "2024-07-01",
            "name": "[parameters('routeTables_name')]",
            "location": "japaneast",
            "properties": {
                "disableBgpRoutePropagation": true,
                "routes": []
            }
        },
        {
            "type": "Microsoft.Network/routeTables/routes",
            "apiVersion": "2024-07-01",
            "name": "[concat(parameters('routeTables_name'), '/default')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/routeTables', parameters('routeTables_name'))]"
            ],
            "properties": {
                "addressPrefix": "10.0.2.0/24",
                "nextHopType": "VirtualAppliance",
                "nextHopIpAddress": "[concat(parameters('routeTablesNexthopIpaddress'))]"
            }
        },
        {
            "type": "Microsoft.Network/firewallPolicies",
            "apiVersion": "2025-05-01",
            "name": "[parameters('firewallPolicies_name')]",
            "location": "japaneast",
            "properties": {
                "sku": {
                    "tier": "Standard"
                },
                "threatIntelMode": "Alert"
            }
        },
        {
            "type": "Microsoft.Network/publicIPAddresses",
            "apiVersion": "2025-05-01",
            "name": "[parameters('PublicIPName_AzureFirewall')]",
            "location": "japaneast",
            "sku": {
                "name": "Standard",
                "tier": "Regional"
            },
            "zones": [
              "1",
              "2",
              "3"
            ],
            "properties": {
                "publicIPAddressVersion": "IPv4",
                "publicIPAllocationMethod": "Static"
            }
        },
        {
            "type": "Microsoft.Network/publicIPAddresses",
            "apiVersion": "2025-05-01",
            "name": "[parameters('PublicIPName_VGW')]",
            "location": "japaneast",
            "sku": {
                "name": "Standard",
                "tier": "Regional"
            },
            "zones": [
              "1",
              "2",
              "3"
            ],
            "properties": {
                "publicIPAddressVersion": "IPv4",
                "publicIPAllocationMethod": "Static"
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworks",
            "apiVersion": "2025-05-01",
            "name": "[parameters('Hub-Vnet-name')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/routeTables', parameters('routeTables_name'))]"
            ],
            "properties": {
                "addressSpace": {
                    "addressPrefixes": [
                        "[parameters('vnetAddressPrefix')]"
                    ]
                },
                "encryption": {
                    "enabled": false,
                    "enforcement": "AllowUnencrypted"
                },
                "privateEndpointVNetPolicies": "Disabled",
                "subnets": [
                    {
                        "name": "AzureFirewallSubnet",
                        "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'AzureFirewallSubnet')]",
                        "properties": {
                            "addressPrefixes": [
                                "10.0.0.0/26"
                            ],
                            "delegations": [],
                            "privateEndpointNetworkPolicies": "Disabled",
                            "privateLinkServiceNetworkPolicies": "Enabled",
                            "defaultOutboundAccess": false
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets"
                    },
                    {
                        "name": "GatewaySubnet",
                        "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'GatewaySubnet')]",
                        "properties": {
                            "addressPrefixes": [
                                "10.0.0.64/27"
                            ],
                            "routeTable": {
                                "id": "[resourceId('Microsoft.Network/routeTables', parameters('routeTables_name'))]"
                            },
                            "delegations": [],
                            "privateEndpointNetworkPolicies": "Disabled",
                            "privateLinkServiceNetworkPolicies": "Enabled",
                            "defaultOutboundAccess": false
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets"
                    },
                    {
                        "name": "inboundEndpointSubnet",
                        "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'inboundEndpointSubnet')]",
                        "properties": {
                            "addressPrefixes": [
                                "10.0.0.96/28"
                            ],
                            "delegations": [
                                {
                                    "name": "Microsoft.Network.dnsResolvers",
                                    "id": "[concat(resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'inboundEndpointSubnet'), '/delegations/Microsoft.Network.dnsResolvers')]",
                                    "properties": {
                                        "serviceName": "Microsoft.Network/dnsResolvers"
                                    },
                                    "type": "Microsoft.Network/virtualNetworks/subnets/delegations"
                                }
                            ],
                            "privateEndpointNetworkPolicies": "Disabled",
                            "privateLinkServiceNetworkPolicies": "Enabled",
                            "defaultOutboundAccess": false
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets"
                    },
                    {
                        "name": "OutboundEndpointSubnet",
                        "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'OutboundEndpointSubnet')]",
                        "properties": {
                            "addressPrefixes": [
                                "10.0.0.112/28"
                            ],
                            "delegations": [
                                {
                                    "name": "Microsoft.Network.dnsResolvers",
                                    "id": "[concat(resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'OutboundEndpointSubnet'), '/delegations/Microsoft.Network.dnsResolvers')]",
                                    "properties": {
                                        "serviceName": "Microsoft.Network/dnsResolvers"
                                    },
                                    "type": "Microsoft.Network/virtualNetworks/subnets/delegations"
                                }
                            ],
                            "privateEndpointNetworkPolicies": "Disabled",
                            "privateLinkServiceNetworkPolicies": "Enabled",
                            "defaultOutboundAccess": false
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets"
                    }
                ],
                "virtualNetworkPeerings": [],
                "enableDdosProtection": false
            }
        },
        {
            "type": "Microsoft.Network/dnsResolvers",
            "apiVersion": "2025-10-01-preview",
            "name": "[parameters('dnsResolvers_name')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
            ],
            "properties": {
                "virtualNetwork": {
                    "id": "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
                }
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworks/subnets",
            "apiVersion": "2025-05-01",
            "name": "[concat(parameters('Hub-Vnet-name'), '/AzureFirewallSubnet')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
            ],
            "properties": {
                "addressPrefixes": [
                    "[concat(variables('HubIPbase'), '.0/26')]"
                ],
                "delegations": [],
                "privateEndpointNetworkPolicies": "Disabled",
                "privateLinkServiceNetworkPolicies": "Enabled",
                "defaultOutboundAccess": false
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworks/subnets",
            "apiVersion": "2025-05-01",
            "name": "[concat(parameters('Hub-Vnet-name'), '/GatewaySubnet')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]",
                 "[resourceId('Microsoft.Network/routeTables', parameters('routeTables_name'))]"
            ],
            "properties": {
                "addressPrefixes": [
                    "[concat(variables('HubIPbase'), '.64/27')]"
                ],
                "routeTable": {
                    "id": "[resourceId('Microsoft.Network/routeTables', parameters('routeTables_name'))]"
                },
                "delegations": [],
                "privateEndpointNetworkPolicies": "Disabled",
                "privateLinkServiceNetworkPolicies": "Enabled",
                "defaultOutboundAccess": false
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworks/subnets",
            "apiVersion": "2025-05-01",
            "name": "[concat(parameters('Hub-Vnet-name'), '/inboundEndpointSubnet')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
            ],
            "properties": {
                "addressPrefixes": [
                    "[concat(variables('HubIPbase'), '.96/28')]"
                ],
                "delegations": [
                    {
                        "name": "Microsoft.Network.dnsResolvers",
                        "id": "[concat(resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'inboundEndpointSubnet'), '/delegations/Microsoft.Network.dnsResolvers')]",
                        "properties": {
                            "serviceName": "Microsoft.Network/dnsResolvers"
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets/delegations"
                    }
                ],
                "privateEndpointNetworkPolicies": "Disabled",
                "privateLinkServiceNetworkPolicies": "Enabled",
                "defaultOutboundAccess": false
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworks/subnets",
            "apiVersion": "2025-05-01",
            "name": "[concat(parameters('Hub-Vnet-name'), '/OutboundEndpointSubnet')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
            ],
            "properties": {
                "addressPrefixes": [
                    "[concat(variables('HubIPbase'), '.112/28')]"
                ],
                "delegations": [
                    {
                        "name": "Microsoft.Network.dnsResolvers",
                        "id": "[concat(resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'OutboundEndpointSubnet'), '/delegations/Microsoft.Network.dnsResolvers')]",
                        "properties": {
                            "serviceName": "Microsoft.Network/dnsResolvers"
                        },
                        "type": "Microsoft.Network/virtualNetworks/subnets/delegations"
                    }
                ],
                "privateEndpointNetworkPolicies": "Disabled",
                "privateLinkServiceNetworkPolicies": "Enabled",
                "defaultOutboundAccess": false
            }
        },
        {
            "type": "Microsoft.Network/dnsResolvers/inboundEndpoints",
            "apiVersion": "2025-10-01-preview",
            "name": "[concat(parameters('dnsResolvers_name'), '/InboundEndpoint')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/dnsResolvers', parameters('dnsResolvers_name'))]",
                "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'inboundEndpointSubnet')]"
            ],
            "properties": {
                "ipConfigurations": [
                    {
                        "subnet": {
                            "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'inboundEndpointSubnet')]"
                        },
                        "privateIpAllocationMethod": "Dynamic"
                    }
                ]
            }
        },
        {
            "type": "Microsoft.Network/dnsResolvers/outboundEndpoints",
            "apiVersion": "2025-10-01-preview",
            "name": "[concat(parameters('dnsResolvers_name'), '/OutboundEndpoint')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/dnsResolvers', parameters('dnsResolvers_name'))]",
                "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'OutboundEndpointSubnet')]"
            ],
            "properties": {
                "subnet": {
                    "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'OutboundEndpointSubnet')]"
                }
            }
        },
        {
            "type": "Microsoft.Network/dnsForwardingRulesets",
            "apiVersion": "2025-10-01-preview",
            "name": "[parameters('dnsForwardingRulesets_name')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/dnsResolvers/outboundEndpoints', parameters('dnsResolvers_name'), 'OutboundEndpoint')]"
            ],
            "properties": {
                "dnsResolverOutboundEndpoints": [
                    {
                        "id": "[resourceId('Microsoft.Network/dnsResolvers/outboundEndpoints', parameters('dnsResolvers_name'), 'OutboundEndpoint')]"
                    }
                ]
            }
        },
        {
            "type": "Microsoft.Network/dnsForwardingRulesets/forwardingRules",
            "apiVersion": "2025-10-01-preview",
            "name": "[concat(parameters('dnsForwardingRulesets_name'), '/default')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/dnsForwardingRulesets', parameters('dnsForwardingRulesets_name'))]"
            ],
            "properties": {
                "domainName": ".",
                "targetDnsServers": [
                    {
                        "ipAddress": "10.0.255.4",
                        "port": 53
                    },
                    {
                        "ipAddress": "10.0.255.5",
                        "port": 53
                    }
                ],
                "forwardingRuleState": "Enabled"
            }
        },
        {
            "type": "Microsoft.Network/dnsForwardingRulesets/virtualNetworkLinks",
            "apiVersion": "2025-10-01-preview",
            "name": "[concat(parameters('dnsForwardingRulesets_name'), '/vnet-hub-prod-network-01-link')]",
            "dependsOn": [
                "[resourceId('Microsoft.Network/dnsForwardingRulesets', parameters('dnsForwardingRulesets_name'))]",
                "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
            ],
            "properties": {
                "virtualNetwork": {
                    "id": "[resourceId('Microsoft.Network/virtualNetworks', parameters('Hub-Vnet-name'))]"
                }
            }
        },
        {
            "type": "Microsoft.Network/virtualNetworkGateways",
            "apiVersion": "2025-05-01",
            "name": "[parameters('VGW_name')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/publicIPAddresses', parameters('PublicIPName_VGW'))]",
                "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'GatewaySubnet')]"
            ],
            "properties": {
                "enablePrivateIpAddress": false,
                "virtualNetworkGatewayMigrationStatus": {
                    "state": "None",
                    "phase": "None"
                },
                "ipConfigurations": [
                    {
                        "name": "default",
                        "id": "[concat(resourceId('Microsoft.Network/virtualNetworkGateways', parameters('VGW_name')), '/ipConfigurations/default')]",
                        "properties": {
                            "privateIPAllocationMethod": "Dynamic",
                            "publicIPAddress": {
                                "id": "[resourceId('Microsoft.Network/publicIPAddresses', parameters('PublicIPName_VGW'))]"
                            },
                            "subnet": {
                                "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'GatewaySubnet')]"
                            }
                        }
                    }
                ],
                "natRules": [],
                "virtualNetworkGatewayPolicyGroups": [],
                "enableBgpRouteTranslationForNat": false,
                "disableIPSecReplayProtection": false,
                "sku": {
                    "name": "VpnGw1AZ",
                    "tier": "VpnGw1AZ"
                },
                "gatewayType": "Vpn",
                "vpnType": "RouteBased",
                "enableBgp": true,
                "enableHighBandwidthVpnGateway": false,
                "activeActive": false,
                "bgpSettings": {
                    "asn": 65525,
                    "bgpPeeringAddress": "[concat(variables('HubIPbase'), '.94')]",
                    "peerWeight": 0,
                    "bgpPeeringAddresses": [
                        {
                            "ipconfigurationId": "[concat(resourceId('Microsoft.Network/virtualNetworkGateways', parameters('VGW_name')), '/ipConfigurations/default')]",
                            "customBgpIpAddresses": []
                        }
                    ]
                },
                "vpnGatewayGeneration": "Generation1",
                "allowRemoteVnetTraffic": false,
                "allowVirtualWanTraffic": false
            }
        },
        {
            "type": "Microsoft.Network/azureFirewalls",
            "apiVersion": "2025-05-01",
            "name": "[parameters('azureFirewalls_name')]",
            "location": "japaneast",
            "dependsOn": [
                "[resourceId('Microsoft.Network/publicIPAddresses', parameters('PublicIPName_AzureFirewall'))]",
                "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'AzureFirewallSubnet')]",
                "[resourceId('Microsoft.Network/firewallPolicies', parameters('firewallPolicies_name'))]"
            ],
            "properties": {
                "sku": {
                    "name": "AZFW_VNet",
                    "tier": "Standard"
                },
                "threatIntelMode": "Alert",
                "additionalProperties": {},
                "ipConfigurations": [
                    {
                        "name": "pip-hub-prod-azfw-01",
                        "id": "[concat(resourceId('Microsoft.Network/azureFirewalls', parameters('azureFirewalls_name')), '/azureFirewallIpConfigurations/pip-hub-prod-azfw-01')]",
                        "properties": {
                            "publicIPAddress": {
                                "id": "[resourceId('Microsoft.Network/publicIPAddresses', parameters('PublicIPName_AzureFirewall'))]"
                            },
                            "subnet": {
                                "id": "[resourceId('Microsoft.Network/virtualNetworks/subnets', parameters('Hub-Vnet-name'), 'AzureFirewallSubnet')]"
                            }
                        }
                    }
                ],
                "networkRuleCollections": [],
                "applicationRuleCollections": [],
                "natRuleCollections": [],
                "firewallPolicy": {
                    "id": "[resourceId('Microsoft.Network/firewallPolicies', parameters('firewallPolicies_name'))]"
                }
            }
        },
        {
            "type": "Microsoft.OperationalInsights/workspaces",
            "apiVersion": "2025-07-01",
            "name": "[parameters('Log Analytics_workspaces_name')]",
            "location": "japaneast",
            "properties": {
                "sku": {
                    "name": "pergb2018"
                },
                "retentionInDays": 30,
                "features": {
                    "legacy": 0,
                    "searchVersion": 1,
                    "enableLogAccessUsingOnlyResourcePermissions": true
                },
                "workspaceCapping": {
                    "dailyQuotaGb": -1
                },
                "publicNetworkAccessForIngestion": "Enabled",
                "publicNetworkAccessForQuery": "Enabled"
            }
        }
    ]
}
