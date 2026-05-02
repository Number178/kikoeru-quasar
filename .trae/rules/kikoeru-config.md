# 网页端配置
`src/pages/Dashboard/Advanced.vue`文件中，用于展示kikoeru服务器的可选配置。
注意里面有两类配置：
1. 网页端配置，通过localStorage存储，不会影响服务器配置。
2. 服务器配置，从服务器requestConfig拉去配置后实时更新，在onSubmit里提交到服务器。
配置文件保存在服务器工作程序的 config/config.json 文件中。