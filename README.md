# ARMテンプレートとは ～ Azureリソースの構築自動化 ～

## 1. 概要

本ドキュメントでは、Azureリソースの構築を自動化するARMテンプレートについて、Hub・Spoke・模擬オンプレミスの3環境の構築例を用いて解説する。Azure Portalによる手動構築との違いを通じて、構築の効率化・標準化や構成管理におけるメリットを理解することを目的とする。

### このドキュメントで学べること

- ARMテンプレートの概要と利用目的
- 手動構築と比較したメリット
- Hub-Spokeネットワークと模擬オンプレミス環境を構築する具体的な活用例
- Azure Portal、Azure CLI、Azure PowerShellによるデプロイ方法
- ARMテンプレートを利用する際の注意点

## 2. ARMテンプレートとは

ARM（Azure Resource Manager）テンプレートとは、Azure上に構築するリソースや設定内容をJSON形式で定義したファイルである。複数のリソースをまとめてデプロイできる。このようにインフラの構成をコードで管理する手法を **IaC（Infrastructure as Code）** と呼ぶ。

```mermaid
flowchart TD
 A[ARMテンプレート JSON] --> B[Azure Resource Manager]
 B --> C[VNet・Subnet]
 B --> D[NSG]
 B --> E[NIC・VM]
```

## 3. なぜARMテンプレートを使用するのか

手動構築では入力ミス、設定漏れ、作業者による構成の差異が発生しやすい。ARMテンプレートは構築の自動化・標準化に役立つ。

| 比較項目 | Azure Portalによる手動構築 | ARMテンプレート |
|---|---|---|
| 構築方法 | 画面から個別に作成 | JSONから一括デプロイ |
| 作業時間 | リソース数に応じて増加 | 短縮可能 |
| ヒューマンエラー | 発生しやすい | 入力ミスを削減 |
| 再現性 | 作業者に依存 | 同一構成を再現しやすい |
| 再利用性 | 手順書を再利用 | テンプレートを再利用 |
| バージョン管理 | 別途管理が必要 | Gitなどで管理可能 |
| 変更前の確認 | 手動確認 | What-Ifで確認可能 |
| 初期準備 | 比較的容易 | テンプレート作成が必要 |

## 4. ARMテンプレートのメリット

### 4-1. 複数リソースの一括構築

VNet、サブネット、NIC、VMなどを一つのファイルで定義し、一括デプロイできる。

### 4-2. 環境の再現性と再利用性

リソース名やIPアドレスをパラメーター化することで、本番・ステージング・開発環境に共通のテンプレートを利用できる。

```mermaid
flowchart TD
 A[共通ARMテンプレート] --> B[本番環境]
 A --> C[ステージング環境]
 A --> D[開発環境]
```

今回のオンプレミス用テンプレートでは、VNetのCIDRを入力するとサブネットやDNSサーバーの設定値も連動して変わる。具体例は第5章を参照。

### 4-3. 依存関係の管理

`dependsOn`で依存関係を定義することで、Azure Resource Managerが作成順序を制御する。依存関係のないリソースは並列で構築できる。

### 4-4. 冪等性（べきとうせい）

同じデプロイ先に同じテンプレートを再デプロイすることで、基本的には定義された構成に状態を合わせることができる。

| 実機の状態 | 動作 |
|---|---|
| リソースが存在しない | 新規作成 |
| 設定が同じ | 原則変更なし |
| 設定が異なる | 更新可能な設定を変更 |

ただし、変更できないプロパティや再デプロイによる影響もあるため、事前確認が必要である。

### 4-5. Gitによる構成管理

GitHubで変更履歴を管理し、Pull Requestでレビューできる。GitHub Actionsと組み合わせればデプロイも自動化できる。

```mermaid
flowchart LR
 A[JSON変更] --> B[Pull Request] --> C[レビュー] --> D[GitHub Actions] --> E[Azure]
```

## 5. Hub-Spokeネットワークの構築例

今回は、Azure上にHub、Spoke、オンプレミスを模擬する3つの環境を構築する。各テンプレートはJapan Eastを指定している。

| テンプレート | 用途 |
|---|---|
| [ARM-Hub-Network-01.js](https://github.com/tky0084/Hub-SpokeNetwork/blob/main/ARM-Hub-Network-01.js) | 共通の通信制御基盤 |
| [ARM-Spoke1-Network.js](https://github.com/tky0084/Hub-SpokeNetwork/blob/main/ARM-Spoke1-Network.js) | 業務システムを想定したVM環境 |
| [ARM-Onpremis-Network.js](https://github.com/tky0084/Hub-SpokeNetwork/blob/main/ARM-Onpremis-Network.js) | オンプレミスを模擬するVM・VPN Gateway環境 |

```mermaid
flowchart TD
 subgraph Hub[Hub VNet: 10.0.0.0/24]
   PIP[Public IP] --- FW[Azure Firewall]
   FP[Firewall Policy] --- FW
   FS[AzureFirewallSubnet: 10.0.0.0/26] --- FW
 end
 subgraph Spoke[Spoke VNet: 10.0.1.0/24]
   RT[Route Table: default via 10.0.0.4] --- S[default: 10.0.1.0/27]
   S --- NIC[NIC / NSG]
   NIC --- VM[Windows VM]
 end
 subgraph Onprem[模擬オンプレミス VNet: 10.0.255.0/24]
   GS[GatewaySubnet: 10.0.255.32/27] --- GW[VPN Gateway]
   GP[Public IP] --- GW
   OS[default: 10.0.255.0/27] --- N1[NIC / NSG]
   OS --- N2[NIC / NSG]
   N1 --- AD1[vmAD01]
   N2 --- AD2[vmAD02]
 end
 Hub -. VNet Peering: 別途設定 .- Spoke
 Hub -. VPN接続: 対向Gatewayなどを別途構築 .- Onprem
```

> 点線は将来的な接続イメージであり、3つのテンプレートだけでは接続は完成しない。オンプレミス側は実際の物理環境ではなくAzure上の模擬環境である。

### 5-1. Hub側

| リソース・設定 | 定義内容 |
|---|---|
| VNet | 10.0.0.0/24 |
| AzureFirewallSubnet | 10.0.0.0/26 |
| Firewall / Policy | Premium |
| Public IP | Standard・Static |
| アプリケーションルール | 10.0.1.4 → `*.google.com` のHTTPS（443）を許可 |

FirewallはPublic IP、サブネット、Policyの作成に依存する。これらの依存関係を定義することで、個別の作成順序を作業者が管理する必要がなくなる。

### 5-2. Spoke側

| リソース・設定 | 定義内容 |
|---|---|
| VNet / defaultサブネット | 10.0.1.0/24 / 10.0.1.0/27 |
| VM | Standard_D2s_v3、Windows Server 2025 Datacenter Azure Edition |
| OSディスク | Premium SSD・127 GiB |
| NIC / NSG | 動的プライベートIP、カスタムNSG規則なし |
| ルートテーブル | 0.0.0.0/0 → 10.0.0.4（VirtualAppliance） |

VMだけでなく、NIC、NSG、サブネットへのルートテーブルの関連付けも一括で定義している。

### 5-3. 模擬オンプレミス側

| リソース・設定 | 定義内容（既定値） |
|---|---|
| VNet | 10.0.255.0/24 |
| defaultサブネット | 10.0.255.0/27 |
| GatewaySubnet | 10.0.255.32/27 |
| VM | vmAD01、vmAD02（各Standard_D2s_v3、Windows Server 2025 Datacenter Azure Edition） |
| NIC / NSG | 各VMに1つずつ、動的IP、カスタムNSG規則なし |
| VPN Gateway | VpnGw1AZ、RouteBased、BGP有効、ASN 65526 |
| Public IP | Standard・Static、ゾーン1・2・3 |
| VNetのDNS設定 | 10.0.255.4、10.0.255.5 |

VM名はADサーバーを想定したものだが、AD DSやDNSサービスのインストール・構成はテンプレートに含まれていない。

### 5-4. パラメーターによる再利用の具体例

オンプレミス側では `onpremvnetAddressPrefix` を変更すると、`variables` と文字列処理関数によって関連する設定値も変わる。

| 設定 | 既定値での生成結果 | 10.0.254.0/24を指定した場合 |
|---|---|---|
| VNet | 10.0.255.0/24 | 10.0.254.0/24 |
| default | 10.0.255.0/27 | 10.0.254.0/27 |
| GatewaySubnet | 10.0.255.32/27 | 10.0.254.32/27 |
| DNS設定 | 10.0.255.4、10.0.255.5 | 10.0.254.4、10.0.254.5 |

このように、複数箇所を個別に変更せずに環境を再利用できる。ただし、入力はネットワーク境界に合った/24のCIDRを前提としており、テンプレート自体に厳密な入力検証はない。

### 5-5. テンプレートを分割するメリット

役割ごとにテンプレートを分割することで、各環境を個別に構築・変更できる。既存のHubを維持したままSpokeを追加するなど、変更対象を限定しやすくなる。ただし、追加環境では名前・アドレスの重複や接続設定を確認する必要がある。

## 6. ARMテンプレートのデプロイ方法

以下では元ファイルの拡張子を `.js` から `.json` に変更したものとする。リソースグループは事前に作成する。以下のリソースグループ名は例であり、利用環境に合わせて変更する。第7章の確認事項を解消し、What-Ifを確認してから実行する。

### 6-1. Azure Portal

1. 「カスタム テンプレートのデプロイ」を検索する。
2. 「エディターで独自のテンプレートを作成する」を選択する。
3. テンプレートを読み込む。
4. サブスクリプション、リソースグループ、パラメーターを指定する。
5. 「確認および作成」を実行する。

### 6-2. Azure CLI

```bash
az deployment group create \
  --resource-group Hub-Network \
  --template-file ARM-Hub-Network-01.json
```

```bash
az deployment group create \
  --resource-group Spoke1-Network \
  --template-file ARM-Spoke1-Network.json
```

```bash
az deployment group create \
  --resource-group Onpremis-Network \
  --template-file ARM-Onpremis-Network.json \
  --parameters onpremvnetAddressPrefix=10.0.255.0/24
```

Spokeとオンプレミスでは `adminUsername` と `adminPassword` が必須である。未指定の場合は対話入力で指定する。パスワードをコマンドやGitに平文で残さないこと。

### 6-3. Azure PowerShell

```powershell
New-AzResourceGroupDeployment `
    -ResourceGroupName "Hub-Network" `
    -TemplateFile "./ARM-Hub-Network-01.json"
```

オンプレミス側の例（Spoke側も同様に管理者資格情報を指定する）：

```powershell
$credential = Get-Credential
New-AzResourceGroupDeployment `
    -ResourceGroupName "Onpremis-Network" `
    -TemplateFile "./ARM-Onpremis-Network.json" `
    -onpremvnetAddressPrefix "10.0.255.0/24" `
    -adminUsername $credential.UserName `
    -adminPassword $credential.Password
```

## 7. ARMテンプレートを使用する際の注意点

| 注意点 | 説明 |
|---|---|
| 固定値 | 環境ごとに異なる値はパラメーター化 |
| 機密情報 | パスワードを直接記述しない |
| APIバージョン | 対応するバージョンを使用 |
| 既存リソース | 再デプロイによる設定変更に注意 |
| Azure RBAC | 構築・更新権限が必要 |
| コスト | Firewall、VPN Gateway、VM、ディスク、Public IPなどに料金が発生。検証終了後は不要なリソースを削除する |
| デプロイ失敗 | 一部リソースが作成された状態で終了する場合がある |

### 7-1. デプロイモード

| モード | 動作 |
|---|---|
| Incremental（増分） | テンプレートにないリソースを原則維持 |
| Complete（完全） | テンプレートにないリソースが削除される可能性がある |

通常はIncrementalを使用する。ただし、定義済みリソースの省略したプロパティが既定値に戻る場合がある。削除を含むライフサイクル管理にはDeployment Stacksも検討する。

### 7-2. 今回のテンプレートの再利用時の確認事項

| 対象 | 確認・改善案 |
|---|---|
| リージョン・VNet・サブネット | パラメーター化 |
| Public IP | 既存IPの直接指定が不要か確認 |
| 外部リソースID | 未使用パラメーターを整理 |
| VNet Peering | 定義の有無を確認し、必要に応じて別途設定 |
| ルートテーブル | ネクストホップをFirewallのIPと整合させる |
| Firewallルール | 送信元IPをVMのIPと整合させる |
| VMサイズ | パラメーター化 |
| OSイメージ | 厳密な再現性が必要ならバージョン固定 |

| VPN接続 | Hub側VPN Gateway、Local Network Gateway、接続リソースなどは未定義。接続方式に応じて別途構築する |
| オンプレミス側BGP | 指定されたBGPアドレス末尾 `.68` はGatewaySubnet（.32/27）の範囲外。自動割り当ての利用や設定の修正を検討する |
| オンプレミス側DNS | NICは動的IPのため、DNS設定の `.4` と `.5` が各VMに確実に割り当てられるとは限らない。静的IP化とDNSサービス構築を検討する |
| オンプレミス側CIDR | /24のネットワークアドレスを指定し、他のVNetと重複しないことを確認する |

特にHub側のPublic IPには既存のIPアドレスが直接記載されているため、新規構築時は割り当て済みIPの指定を削除するなどの見直しが必要である。SpokeのFirewall経由通信にはPeeringと実際のFirewall IPの確認も必要となる。

本資料は2026年12月16日にGitHub上の3つのテンプレートを取得して確認した内容に基づく。元のARMファイルは変更しておらず、実機デプロイ検証も行っていない。

### 7-3. デプロイ前の変更確認（What-If）

実際に変更する前に、どのような変更が発生するかを確認できる。

```bash
az deployment group what-if \
  --resource-group Hub-Network \
  --template-file ARM-Hub-Network-01.json
```

```powershell
New-AzResourceGroupDeployment `
    -ResourceGroupName "Hub-Network" `
    -TemplateFile "./ARM-Hub-Network-01.json" `
    -WhatIf
```

出力イメージ（実行結果ではない）：

```text
+ Create    Virtual Network
+ Create    Azure Firewall
~ Modify    Firewall Policy
= NoChange  Public IP Address
```

What-Ifですべての影響を完全に予測できるわけではない。

## 8. まとめ

ARMテンプレートの本質は、構築作業の自動化だけでなく、インフラのあるべき状態をコードとして定義し、再現性のある構成管理を実現することにある。

- 複数リソースの一括構築
- 作業効率化とヒューマンエラーの削減
- 環境の再現性と再利用性の向上
- リソース間の依存関係の管理
- Gitによる変更履歴管理とレビュー
- CI/CDによる構築自動化

参考：[Microsoft Learn – ARMテンプレートの概要](https://learn.microsoft.com/ja-jp/azure/azure-resource-manager/templates/overview) / [ARMテンプレートリファレンス](https://learn.microsoft.com/ja-jp/azure/templates/)
