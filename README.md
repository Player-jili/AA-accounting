# AA-accounting (uni-app + uniCloud)

一个基于 uni-app（Vue3）+ uniCloud 的 AA 制活动记账小程序示例项目：支持微信登录、创建/加入活动、添加成员、记录消费项目与分摊统计。

## 功能概览

- 微信小程序登录（通过 `jscode2session` 获取 openid，并在云数据库中创建/查询用户）
- 活动（Activity）
  - 创建活动、查看活动列表/详情、结算活动、对当前用户隐藏活动
  - 预设成员与成员认领/加入
- 项目（Project）
  - 在活动下创建/编辑/删除消费项目
  - 选择付款人、选择参与人
- 统计（User Expense）
  - 记录并维护活动维度的个人支付/分摊/净额

页面路由见 [pages.json](pages.json)。

## 技术栈

- uni-app（Vue 3）
- uniCloud（本仓库目录为 `uniCloud-alipay/`，云函数为云对象形式 `*.obj.js`）
- uni-ui / uni_modules 组件库

## 目录结构

```
.
├─ pages/                         # 前端页面
├─ uniCloud-alipay/
│  ├─ cloudfunctions/             # 云对象（activity/login/member/project）
│  └─ database/                   # 云数据库 schema
├─ uni_modules/                   # 组件与公共模块
├─ manifest.json                  # uni-app 配置（小程序 appid 需自行填写）
└─ pages.json
```

## 快速开始（本地开发）

### 1) 使用 HBuilderX 运行

1. 使用 HBuilderX 打开本项目目录
2. 选择运行到微信开发者工具（mp-weixin）
3. 确认已在 HBuilderX 中绑定/关联 uniCloud 服务空间，并完成云函数与数据库初始化（见下文）

### 2) 配置微信小程序 appid

本仓库已将 `manifest.json` 的 `mp-weixin.appid` 设置为占位符。你需要替换为自己的小程序 AppID：

- 配置文件：[manifest.json](manifest.json)

## uniCloud 部署/初始化

### 1) 云数据库表（schema）

schema 位于：

- [uniCloud-alipay/database](uniCloud-alipay/database)

主要集合：

- `user`：用户（openid、昵称、头像等）
- `activity`：活动
- `activity_member`：活动成员（预设/认领/退出等）
- `project`：消费项目
- `user_expense`：活动维度的用户统计

### 2) 云对象（云函数）

云对象位于：

- [uniCloud-alipay/cloudfunctions/activity](uniCloud-alipay/cloudfunctions/activity)
- [uniCloud-alipay/cloudfunctions/login](uniCloud-alipay/cloudfunctions/login)
- [uniCloud-alipay/cloudfunctions/member](uniCloud-alipay/cloudfunctions/member)
- [uniCloud-alipay/cloudfunctions/project](uniCloud-alipay/cloudfunctions/project)

前端通过 `uniCloud.importObject(...)` 调用。

### 3) 运行环境变量（重要）

为了避免泄露密钥，微信 `AppID/AppSecret` 不写入仓库代码，需在 uniCloud 运行环境配置：

- `WX_APPID`：微信小程序 AppID
- `WX_APPSECRET`：微信小程序 AppSecret

对应读取位置：

- [login.loginApi](uniCloud-alipay/cloudfunctions/login/index.obj.js)

## 隐私与开源注意事项

- 不要把真实的 `AppSecret`、`project.private.config.json`、构建产物等提交到开源仓库。
- 本项目已提供 [.gitignore](.gitignore) 来忽略常见本地目录与构建产物（如 `unpackage/`）。
- 数据库中会存储用户标识与基础资料（如 openid、昵称、头像）。对外发布时建议提供隐私说明并按实际业务做最小化采集。

## License

如需开源协议，请在仓库中自行添加对应 LICENSE 文件并在此处说明。

