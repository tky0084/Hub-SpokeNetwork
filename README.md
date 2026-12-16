# ARMテンプレートとは ～ Azureリソースの構築自動化 ～

## 1. 概要

本ドキュメントでは、Azureリソースの構築を自動化するARMテンプレートについて、Hub-Spokeネットワークの構築例を用いて解説する。Azure Portalによる手動構築との違いを通じて、構築の効率化・標準化や構成管理におけるメリットを理解することを目的とする。

### このドキュメントで学べること

- ARMテンプレートの概要と利用目的
- 手動構築と比較したメリット
- Hub-Spokeネットワークを構築する具体的な活用例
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

| テンプレート | 用途 |
|---|---|
| [ARM-Hub-Network-01.js](https://github.com/tky0084/Hub-SpokeNetwork/blob/main/ARM-Hub-Network-01.js) | Hub側ネットワーク |
| [ARM-Spoke1-Network.js](https://github.com/tky0084/Hub-SpokeNetwork/blob/main/ARM-Spoke1-Network.js) | Spoke側ネットワーク・VM |

```mermaid
flowchart TD
 subgraph Hub[Hub VNet: 10.0.0.0/24]
 PIP[Public IP] --> FW[Azure Firewall]
 FP[Firewall Policy] --- FW
 end
 subgraph Spoke[Spoke VNet: 10.0.1.0/24]
 RT[Route Table] --- S[Subnet: 10.0.1.0/27]
 S --- NIC[NIC]
 NSG[NSG] --- NIC
 NIC --- VM[Windows VM]
 end
 FW -. VNet Peering 別途設定 .- S
```

### 5-1. Hub側

| リソース | 設定例 |
|---|---|
| リージョン | Japan East |
| VNet | 10.0.0.0/24 |
| AzureFirewallSubnet | 10.0.0.0/26 |
| Azure Firewall / Firewall Policy | Premium |
| Public IP | Standard・Static |
| 規則コレクショングループ | DefaultApplicationRuleCollectionGroup |
| アプリケーションルール | 10.0.1.4から*.google.comへのHTTPS通信を許可 |

### 5-2. Spoke側

| リソース | 設定例 |
|---|---|
| リージョン | Japan East |
| VNet | 10.0.1.0/24 |
| サブネット | 10.0.1.0/27 |
| VM | Standard_D2s_v3 |
| OS | Windows Server 2025 Datacenter Azure Edition |
| OSディスク | Premium SSD・127 GiB |
| NIC | プライベートIP動的割り当て |
| NSG | カスタムセキュリティ規則なし |
| ルートテーブル | 0.0.0.0/0 → 10.0.0.4 |

### 5-3. テンプレートを分割するメリット

HubとSpokeを役割ごとに分割すると、Hubを維持したままSpokeを追加しやすい。追加時はリソース名やアドレス空間をパラメーター化し、IPの重複を防ぐ必要がある。

```mermaid
flowchart TD
 H[Hub Network / Azure Firewall] --- S1[Spoke 1]
 H -.-> S2[Spoke 2]
 H -.-> S3[Spoke 3]
```

## 6. ARMテンプレートのデプロイ方法

以下では元ファイルの拡張子を `.js` から `.json` に変更したものとする。リソースグループは事前に作成する。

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

必須パラメーターは実際のテンプレートの定義に従って指定する。パスワードは対話入力などで安全に指定する。

### 6-3. Azure PowerShell

```powershell
New-AzResourceGroupDeployment `
    -ResourceGroupName "Hub-Network" `
    -TemplateFile "./ARM-Hub-Network-01.json"
```

## 7. ARMテンプレートを使用する際の注意点

| 注意点 | 説明 |
|---|---|
| 固定値 | 環境ごとに異なる値はパラメーター化 |
| 機密情報 | パスワードを直接記述しない |
| APIバージョン | 対応するバージョンを使用 |
| 既存リソース | 再デプロイによる設定変更に注意 |
| Azure RBAC | 構築・更新権限が必要 |
| コスト | FirewallやVMなどに料金が発生 |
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

本資料の構成値は前回の解説に基づく。今回のファイル化に際して元テンプレートの再取得・実機デプロイ検証は行っていないため、利用前に原本と照合すること。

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
