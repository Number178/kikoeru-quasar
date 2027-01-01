export default function () {
  return {
    auth: false, // 是否启用用户验证
    name: '',
    group: '',
    allowFileWrite: true // 是否允许调用作品文件写接口（兼容旧服务端默认 true）
  }
}
