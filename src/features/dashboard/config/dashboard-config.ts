import {
  Users,
  User03Icon,
  LockedIcon,
  ProjectorIcon,
  IceCubesIcon,
  DeliveryReturnIcon,
  Building03Icon,
  HomeIcon,
  PackageIcon,
  Boxes,
  TaskDaily02Icon,
  DashboardSquareSettingIcon,
  DatabaseIcon,
} from '@hugeicons/core-free-icons'

export interface NavItem {
  title: string
  url: string
  icon?: any
  isActive?: boolean
  /** Permission ID required to see this item. Admins bypass this check. */
  requiredPermission?: string
  items?: {
    title: string
    url: string
    /** Permission ID required for this sub-item (defaults to parent's) */
    requiredPermission?: string
  }[]
}

export const dashboardConfig = {
  user: {
    name: "shadcn",
    email: "m@example.com",
    avatar: "/avatars/shadcn.jpg",
  },
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: HomeIcon,
      isActive: true,
      // No requiredPermission — all authenticated users can see the dashboard
    },
    {
      title: "Pedidos",
      url: "/dashboard/pedidos",
      icon: TaskDaily02Icon,
      isActive: false,
      requiredPermission: "orders:read",
      items: [
        {
          title: "Crear pedido",
          url: "/dashboard/pedidos/nuevo",
          requiredPermission: "orders:create",
        },
        {
          title: "Lista de pedidos",
          url: "/dashboard/pedidos",
          requiredPermission: "orders:read",
        },
      ],
    },
    {
      title: "Inventario",
      url: "/dashboard/inventario",
      icon: PackageIcon,
      isActive: false,
      requiredPermission: "inventory:read",
      items: [
        {
          title: "Crear inventario",
          url: "/dashboard/inventario/nuevo",
          requiredPermission: "inventory:write",
        },
        {
          title: "Inventario existente",
          url: "/dashboard/inventario",
          requiredPermission: "inventory:read",
        },
      ],
    },
    {
      title: "Artículos",
      url: "/dashboard/articulos",
      icon: Boxes,
      isActive: false,
      requiredPermission: "articles:read",
      items: [
        {
          title: "Crear artículo",
          url: "/dashboard/articulos/nuevo",
          requiredPermission: "articles:create",
        },
        {
          title: "Lista de artículos",
          url: "/dashboard/articulos",
          requiredPermission: "articles:read",
        },
      ],
    },
    {
      title: "Clientes",
      url: "/dashboard/clientes",
      icon: User03Icon,
      requiredPermission: "customers:read",
    },
    {
      title: "Usuarios",
      url: "/dashboard/usuarios",
      icon: Users,
      requiredPermission: "users:read",
    },
    {
      title: "Categorias",
      url: "/dashboard/categorias",
      icon: DashboardSquareSettingIcon,
      requiredPermission: "categories:read",
    },
    {
      title: "Roles y permisos",
      url: "/dashboard/roles-permisos",
      icon: LockedIcon,
      isActive: false,
      requiredPermission: "users:read",
      items: [
        {
          title: "Crear roles",
          url: "/dashboard/roles-permisos/nuevo",
          requiredPermission: "users:write",
        },
        {
          title: "Lista de roles",
          url: "/dashboard/roles-permisos",
          requiredPermission: "users:read",
        },
      ],
    },
    {
      title: "Consumo interno",
      url: "/dashboard/consumo-interno",
      icon: DeliveryReturnIcon,
      requiredPermission: "consumo:read",
    },
    {
      title: "Materia prima",
      url: "/dashboard/materia-prima",
      icon: IceCubesIcon,
      requiredPermission: "raw_materials:read",
    },
  ] as NavItem[],
  projects: [
    {
      name: "Proyecto",
      url: "#",
      icon: ProjectorIcon,
    },
  ],
}

export const businessList = [
  {
    name: "Opción 1",
    logo: Building03Icon,
    plan: "Free",
  },
  {
    name: "Opción 2",
    logo: Building03Icon,
    plan: "Premium",
  },
  {
    name: "Gestionar Base de Datos",
    logo: DatabaseIcon,
    url: "/dashboard/configuracion",
  },
]